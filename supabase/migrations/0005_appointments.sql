-- Qless 0005: appointments + business hours (MVP)
-- Run in the Supabase SQL editor AFTER 0004.
-- Design: reserved time slots per service. No auto-jumping of walk-in queues.

create extension if not exists "btree_gist";

-- ---------------------------------------------------------------------------
-- business_hours: one row per weekday (0=Sunday..6=Saturday).
-- Missing row = default 09:00–17:00 open (so existing businesses work).
-- ---------------------------------------------------------------------------

create table public.business_hours (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses (id) on delete cascade,
  day_of_week smallint not null check (day_of_week between 0 and 6),
  open_time time not null default '09:00',
  close_time time not null default '17:00',
  is_closed boolean not null default false,
  unique (business_id, day_of_week),
  check (open_time < close_time)
);

-- ---------------------------------------------------------------------------
-- appointments: BOOKED slots. Overlap protection lives in book_appointment
-- (advisory lock + check), cancelled/no-show rows never block.
-- ---------------------------------------------------------------------------

create table public.appointments (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses (id) on delete cascade,
  service_id uuid not null references public.services (id) on delete restrict,
  display_name text not null check (char_length(display_name) between 1 and 60),
  start_time timestamptz not null,
  end_time timestamptz not null,
  status text not null default 'BOOKED'
    check (status in ('BOOKED', 'COMPLETED', 'CANCELLED', 'NOSHOW')),
  access_token text not null unique default encode(extensions.gen_random_bytes(24), 'hex'),
  created_at timestamptz not null default now(),
  check (end_time > start_time)
);

create index appointments_business_start_idx
  on public.appointments (business_id, start_time);
create index appointments_business_status_idx
  on public.appointments (business_id, status, start_time);

-- ---------------------------------------------------------------------------
-- RLS: hours are public (needed for slot display); appointments are
-- members-only. Public booking goes through SECURITY DEFINER RPCs.
-- ---------------------------------------------------------------------------

alter table public.business_hours enable row level security;

drop policy if exists "Hours are publicly readable" on public.business_hours;
create policy "Hours are publicly readable"
  on public.business_hours for select to anon, authenticated
  using (
    public.is_business_member(business_id)
    or exists (
      select 1 from public.businesses b
      where b.id = business_hours.business_id and b.is_active
    )
  );

drop policy if exists "Managers manage hours" on public.business_hours;
create policy "Managers manage hours"
  on public.business_hours for all to authenticated
  using (public.can_manage_business(business_id))
  with check (public.can_manage_business(business_id));

alter table public.appointments enable row level security;

drop policy if exists "Members read appointments" on public.appointments;
create policy "Members read appointments"
  on public.appointments for select to authenticated
  using (public.is_business_member(business_id));

drop policy if exists "Members write appointments" on public.appointments;
create policy "Members write appointments"
  on public.appointments for all to authenticated
  using (public.is_business_member(business_id))
  with check (public.is_business_member(business_id));

grant select on public.business_hours to anon, authenticated;
grant select, insert, update, delete on public.business_hours to authenticated;
grant select, insert, update on public.appointments to authenticated;

-- ---------------------------------------------------------------------------
-- get_availability: free 15-min-grid slots for a service on a given day.
-- Returns [{start, end, available}] — no customer names leak.
-- ---------------------------------------------------------------------------

create or replace function public.get_availability(
  p_business_id uuid,
  p_service_id uuid,
  p_day date
)
returns jsonb
language plpgsql
security definer
set search_path = public
stable
as $$
declare
  v_tz text;
  v_dur int;
  v_dow smallint;
  v_open time := '09:00';
  v_close time := '17:00';
  v_day_start timestamptz;
  v_cursor timestamptz;
  v_cursor_end timestamptz;
  v_min_start timestamptz := now() + interval '30 minutes';
  v_max_day date := (now() + interval '30 days')::date;
  v_out jsonb := '[]'::jsonb;
  v_taken boolean;
begin
  select b.timezone into v_tz from public.businesses b
    where b.id = p_business_id and b.is_active;
  if not found then
    raise exception 'Business not found.';
  end if;

  select s.duration_minutes into v_dur from public.services s
    where s.id = p_service_id and s.business_id = p_business_id and s.is_active;
  if not found then
    raise exception 'Service unavailable.';
  end if;

  if p_day < (now() at time zone v_tz)::date or p_day > v_max_day then
    raise exception 'Day must be between today and 30 days out.';
  end if;

  v_dow := ((extract(isodow from p_day)::int) % 7)::smallint;
  select h.open_time, h.close_time into v_open, v_close
    from public.business_hours h
    where h.business_id = p_business_id
      and h.day_of_week = v_dow
      and not h.is_closed;
  if not found then
    -- No row: default hours; but a CLOSED row means closed all day.
    if exists (
      select 1 from public.business_hours h
      where h.business_id = p_business_id
        and h.day_of_week = v_dow and h.is_closed
    ) then
      return '[]'::jsonb;
    end if;
  end if;

  v_day_start := timezone(v_tz, (p_day::text || ' 00:00')::timestamp);
  v_cursor := v_day_start + v_open;

  while v_cursor + (v_dur || ' minutes')::interval <= v_day_start + v_close loop
    v_cursor_end := v_cursor + (v_dur || ' minutes')::interval;
    if v_cursor >= v_min_start then
      select exists (
        select 1 from public.appointments a
        where a.business_id = p_business_id
          and a.service_id = p_service_id
          and a.status = 'BOOKED'
          and a.start_time < v_cursor_end
          and a.end_time > v_cursor
      ) into v_taken;
      v_out := v_out || jsonb_build_object(
        'start', v_cursor,
        'end', v_cursor_end,
        'available', not v_taken
      );
    end if;
    v_cursor := v_cursor + interval '15 minutes';
  end loop;

  return v_out;
end;
$$;

-- ---------------------------------------------------------------------------
-- book_appointment: public booking with advisory-lock serialisation,
-- overlap check, hours + lead-time validation. Idempotent via token reuse? No
-- — each booking is a distinct slot; double-submit guard is the slot check.
-- ---------------------------------------------------------------------------

create or replace function public.book_appointment(
  p_business_id uuid,
  p_service_id uuid,
  p_display_name text,
  p_start timestamptz
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_tz text;
  v_dur int;
  v_name text;
  v_end timestamptz;
  v_dow smallint;
  v_open time := '09:00';
  v_close time := '17:00';
  v_day date;
  v_day_start timestamptz;
  v_appt public.appointments%rowtype;
begin
  perform pg_advisory_xact_lock(hashtext(p_business_id::text));

  v_name := btrim(p_display_name);
  if v_name is null or char_length(v_name) < 1 or char_length(v_name) > 60 then
    raise exception 'Enter a display name (1-60 characters).';
  end if;

  select b.timezone into v_tz from public.businesses b
    where b.id = p_business_id and b.is_active;
  if not found then
    raise exception 'Business not found.';
  end if;

  select s.duration_minutes into v_dur from public.services s
    where s.id = p_service_id and s.business_id = p_business_id and s.is_active;
  if not found then
    raise exception 'Service unavailable.';
  end if;

  if p_start < now() + interval '30 minutes' then
    raise exception 'Book at least 30 minutes ahead.';
  end if;
  if p_start > now() + interval '30 days' then
    raise exception 'Bookings open up to 30 days ahead.';
  end if;

  v_end := p_start + (v_dur || ' minutes')::interval;
  v_day := (p_start at time zone v_tz)::date;
  v_dow := ((extract(isodow from p_start at time zone v_tz)::int) % 7)::smallint;

  select h.open_time, h.close_time into v_open, v_close
    from public.business_hours h
    where h.business_id = p_business_id
      and h.day_of_week = v_dow
      and not h.is_closed;
  if not found then
    if exists (
      select 1 from public.business_hours h
      where h.business_id = p_business_id
        and h.day_of_week = v_dow and h.is_closed
    ) then
      raise exception 'Business is closed that day.';
    end if;
  end if;

  v_day_start := timezone(v_tz, (v_day::text || ' 00:00')::timestamp);
  if p_start < v_day_start + v_open
    or v_end > v_day_start + v_close then
    raise exception 'Slot is outside business hours.';
  end if;

  if exists (
    select 1 from public.appointments a
    where a.business_id = p_business_id
      and a.service_id = p_service_id
      and a.status = 'BOOKED'
      and a.start_time < v_end
      and a.end_time > p_start
  ) then
    raise exception 'That slot was just taken — pick another.';
  end if;

  insert into public.appointments
    (business_id, service_id, display_name, start_time, end_time)
  values
    (p_business_id, p_service_id, v_name, p_start, v_end)
  returning * into v_appt;

  return jsonb_build_object(
    'id', v_appt.id,
    'access_token', v_appt.access_token,
    'start_time', v_appt.start_time,
    'end_time', v_appt.end_time,
    'status', v_appt.status
  );
end;
$$;

-- ---------------------------------------------------------------------------
-- cancel_appointment: customer cancels with their private token.
-- ---------------------------------------------------------------------------

create or replace function public.cancel_appointment(p_token text)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_appt public.appointments%rowtype;
begin
  select * into v_appt from public.appointments
    where access_token = p_token limit 1 for update;
  if not found then
    raise exception 'Booking not found.';
  end if;
  if v_appt.status <> 'BOOKED' then
    raise exception 'This booking can no longer be cancelled.';
  end if;
  if v_appt.start_time < now() then
    raise exception 'Past bookings cannot be cancelled.';
  end if;

  update public.appointments set status = 'CANCELLED'
    where id = v_appt.id returning * into v_appt;
  return jsonb_build_object('id', v_appt.id, 'status', v_appt.status);
end;
$$;

-- ---------------------------------------------------------------------------
-- staff_appointment_update: BOOKED -> COMPLETED | CANCELLED | NOSHOW.
-- ---------------------------------------------------------------------------

create or replace function public.staff_appointment_update(
  p_appointment_id uuid,
  p_to_status text
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_appt public.appointments%rowtype;
begin
  if auth.uid() is null then
    raise exception 'Not authenticated.';
  end if;
  if p_to_status not in ('COMPLETED', 'CANCELLED', 'NOSHOW') then
    raise exception 'Unknown status.';
  end if;

  select * into v_appt from public.appointments
    where id = p_appointment_id for update;
  if not found then
    raise exception 'Booking not found.';
  end if;
  if not public.is_business_member(v_appt.business_id) then
    raise exception 'Not authorized.';
  end if;
  if v_appt.status <> 'BOOKED' then
    raise exception 'Only upcoming bookings can be updated.';
  end if;

  update public.appointments set status = p_to_status
    where id = p_appointment_id returning * into v_appt;
  return jsonb_build_object('id', v_appt.id, 'status', v_appt.status);
end;
$$;

grant execute on function public.get_availability(uuid, uuid, date) to anon, authenticated;
grant execute on function public.book_appointment(uuid, uuid, text, timestamptz) to anon, authenticated;
grant execute on function public.cancel_appointment(text) to anon, authenticated;
grant execute on function public.staff_appointment_update(uuid, text) to authenticated;

-- Realtime for the staff appointments board.
alter table public.appointments replica identity full;

do $$
begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and tablename = 'appointments'
  ) then
    alter publication supabase_realtime add table public.appointments;
  end if;
end $$;

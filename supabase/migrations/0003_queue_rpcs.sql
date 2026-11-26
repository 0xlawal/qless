-- Qless RPCs: server-side queue operations (MVP)
-- Run AFTER 0002 in the Supabase SQL editor.
-- All functions are SECURITY DEFINER: validation lives here, not in clients.

-- ---------------------------------------------------------------------------
-- join_queue: public customer join (anon allowed) + staff walk-ins.
-- Idempotent via p_idempotency_key. Returns the ticket + live position.
-- ---------------------------------------------------------------------------

create or replace function public.join_queue(
  p_business_id uuid,
  p_service_id uuid,
  p_display_name text,
  p_idempotency_key uuid default null
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_business public.businesses%rowtype;
  v_service public.services%rowtype;
  v_entry public.queue_entries%rowtype;
  v_name text;
  v_position int;
  v_wait int;
begin
  v_name := btrim(p_display_name);
  if v_name is null or char_length(v_name) < 1 or char_length(v_name) > 60 then
    raise exception 'Enter a display name (1-60 characters).';
  end if;

  select * into v_business from public.businesses where id = p_business_id;
  if not found or not v_business.is_active then
    raise exception 'Business not found.';
  end if;
  if not v_business.queue_open then
    raise exception 'Queue is currently paused. Please try again later.';
  end if;

  select * into v_service
    from public.services
    where id = p_service_id and business_id = p_business_id;
  if not found or not v_service.is_active then
    raise exception 'Service unavailable.';
  end if;

  -- Duplicate-submission guard: same key returns the original ticket.
  if p_idempotency_key is not null then
    select * into v_entry
      from public.queue_entries
      where business_id = p_business_id
        and idempotency_key = p_idempotency_key
      limit 1;
    if found then
      select count(*)::int + 1 into v_position
        from public.queue_entries
        where business_id = p_business_id
          and status = 'WAITING'
          and sequence_number < v_entry.sequence_number;
      select coalesce(sum(s.duration_minutes), 0)::int into v_wait
        from public.queue_entries q
        join public.services s on s.id = q.service_id
        where q.business_id = p_business_id
          and q.status = 'WAITING'
          and q.sequence_number < v_entry.sequence_number;
      -- Requeued/skipped entries report position only while WAITING.
      if v_entry.status <> 'WAITING' then
        v_position := null;
        v_wait := 0;
      end if;
      return jsonb_build_object(
        'id', v_entry.id,
        'ticket_number', v_entry.ticket_number,
        'access_token', v_entry.access_token,
        'status', v_entry.status,
        'position', v_position,
        'estimated_wait_minutes', v_wait,
        'duplicate', true
      );
    end if;
  end if;

  -- Insert with a temp ticket, then stamp the human ticket from the sequence.
  insert into public.queue_entries
    (business_id, service_id, display_name, ticket_number, status, idempotency_key)
  values
    (p_business_id, p_service_id, v_name,
     'TMP-' || encode(gen_random_bytes(8), 'hex'), 'WAITING', p_idempotency_key)
  returning * into v_entry;

  update public.queue_entries
    set ticket_number = 'Q-' || lpad(sequence_number::text, 4, '0')
    where id = v_entry.id
  returning * into v_entry;

  insert into public.queue_events (business_id, queue_entry_id, actor_user_id, event_type)
  values (p_business_id, v_entry.id, auth.uid(), 'ENTRY_CREATED');

  select count(*)::int + 1 into v_position
    from public.queue_entries
    where business_id = p_business_id
      and status = 'WAITING'
      and sequence_number < v_entry.sequence_number;

  select coalesce(sum(s.duration_minutes), 0)::int into v_wait
    from public.queue_entries q
    join public.services s on s.id = q.service_id
    where q.business_id = p_business_id
      and q.status = 'WAITING'
      and q.sequence_number < v_entry.sequence_number;

  return jsonb_build_object(
    'id', v_entry.id,
    'ticket_number', v_entry.ticket_number,
    'access_token', v_entry.access_token,
    'status', v_entry.status,
    'position', v_position,
    'estimated_wait_minutes', v_wait,
    'duplicate', false
  );
end;
$$;

-- ---------------------------------------------------------------------------
-- get_ticket: private ticket lookup by access token (anon allowed).
-- Returns ONLY this entry's fields — never the rest of the queue.
-- ---------------------------------------------------------------------------

create or replace function public.get_ticket(p_token text)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_entry public.queue_entries%rowtype;
  v_business public.businesses%rowtype;
  v_service public.services%rowtype;
  v_position int;
  v_wait int;
begin
  select * into v_entry
    from public.queue_entries
    where access_token = p_token
    limit 1;
  if not found then
    raise exception 'Ticket not found.';
  end if;

  select * into v_business
    from public.businesses where id = v_entry.business_id;
  select * into v_service
    from public.services where id = v_entry.service_id;

  if v_entry.status = 'WAITING' then
    select count(*)::int + 1 into v_position
      from public.queue_entries
      where business_id = v_entry.business_id
        and status = 'WAITING'
        and sequence_number < v_entry.sequence_number;
    select coalesce(sum(s.duration_minutes), 0)::int into v_wait
      from public.queue_entries q
      join public.services s on s.id = q.service_id
      where q.business_id = v_entry.business_id
        and q.status = 'WAITING'
        and q.sequence_number < v_entry.sequence_number;
  else
    v_position := null;
    v_wait := 0;
  end if;

  return jsonb_build_object(
    'id', v_entry.id,
    'ticket_number', v_entry.ticket_number,
    'status', v_entry.status,
    'display_name', v_entry.display_name,
    'created_at', v_entry.created_at,
    'business_name', v_business.name,
    'business_slug', v_business.slug,
    'service_name', v_service.name,
    'service_duration_minutes', v_service.duration_minutes,
    'position', v_position,
    'estimated_wait_minutes', v_wait
  );
end;
$$;

-- ---------------------------------------------------------------------------
-- call_next: atomically claim the next WAITING customer (staff only).
-- FOR UPDATE SKIP LOCKED => two staff can never grab the same customer.
-- ---------------------------------------------------------------------------

create or replace function public.call_next(p_business_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_entry public.queue_entries%rowtype;
  v_service public.services%rowtype;
begin
  if auth.uid() is null then
    raise exception 'Not authenticated.';
  end if;
  if not public.is_business_member(p_business_id) then
    raise exception 'Not authorized.';
  end if;

  select * into v_entry
    from public.queue_entries
    where business_id = p_business_id and status = 'WAITING'
    order by sequence_number
    limit 1
    for update skip locked;

  if not found then
    return jsonb_build_object('entry', null);
  end if;

  update public.queue_entries
    set status = 'CALLED', called_at = now()
    where id = v_entry.id
  returning * into v_entry;

  insert into public.queue_events (business_id, queue_entry_id, actor_user_id, event_type)
  values (p_business_id, v_entry.id, auth.uid(), 'CUSTOMER_CALLED');

  select * into v_service from public.services where id = v_entry.service_id;

  return jsonb_build_object('entry', jsonb_build_object(
    'id', v_entry.id,
    'ticket_number', v_entry.ticket_number,
    'display_name', v_entry.display_name,
    'status', v_entry.status,
    'service_name', v_service.name
  ));
end;
$$;

-- ---------------------------------------------------------------------------
-- transition_entry: every other status change (staff only), with the same
-- transition rules as src/services/queue-service.ts enforced in the DB.
-- ---------------------------------------------------------------------------

create or replace function public.transition_entry(
  p_entry_id uuid,
  p_to_status text
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_entry public.queue_entries%rowtype;
  v_allowed boolean := false;
  v_event text;
begin
  if auth.uid() is null then
    raise exception 'Not authenticated.';
  end if;
  if p_to_status not in
    ('WAITING', 'CALLED', 'SERVING', 'COMPLETED', 'SKIPPED', 'CANCELLED') then
    raise exception 'Unknown status.';
  end if;

  select * into v_entry
    from public.queue_entries where id = p_entry_id
    for update;
  if not found then
    raise exception 'Entry not found.';
  end if;
  if not public.is_business_member(v_entry.business_id) then
    raise exception 'Not authorized.';
  end if;

  -- Mirror of queue-service.ts ALLOWED_TRANSITIONS. Keep in sync.
  v_allowed :=
    (v_entry.status = 'WAITING'  and p_to_status in ('CALLED', 'SKIPPED', 'CANCELLED'))
    or (v_entry.status = 'CALLED'   and p_to_status in ('SERVING', 'SKIPPED', 'CANCELLED'))
    or (v_entry.status = 'SERVING'  and p_to_status in ('COMPLETED', 'CANCELLED'))
    or (v_entry.status = 'SKIPPED'  and p_to_status in ('WAITING'));
  if not v_allowed then
    raise exception 'Invalid transition from % to %.', v_entry.status, p_to_status;
  end if;

  update public.queue_entries
    set status = p_to_status,
        called_at = case when p_to_status = 'CALLED' then now() else called_at end,
        started_at = case when p_to_status = 'SERVING' then now() else started_at end,
        completed_at = case when p_to_status = 'COMPLETED' then now() else completed_at end,
        cancelled_at = case when p_to_status = 'CANCELLED' then now() else cancelled_at end
    where id = p_entry_id
  returning * into v_entry;

  v_event := case p_to_status
    when 'CALLED' then 'CUSTOMER_CALLED'
    when 'SERVING' then 'SERVICE_STARTED'
    when 'COMPLETED' then 'SERVICE_COMPLETED'
    when 'SKIPPED' then 'ENTRY_SKIPPED'
    when 'CANCELLED' then 'ENTRY_CANCELLED'
    when 'WAITING' then 'ENTRY_REQUEUED'
  end;

  insert into public.queue_events (business_id, queue_entry_id, actor_user_id, event_type)
  values (v_entry.business_id, v_entry.id, auth.uid(), v_event);

  return jsonb_build_object(
    'id', v_entry.id,
    'ticket_number', v_entry.ticket_number,
    'status', v_entry.status
  );
end;
$$;

-- ---------------------------------------------------------------------------
-- cancel_ticket: customer cancels their own entry with the private token.
-- Only WAITING or CALLED entries can be cancelled by the customer.
-- ---------------------------------------------------------------------------

create or replace function public.cancel_ticket(p_token text)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_entry public.queue_entries%rowtype;
begin
  select * into v_entry
    from public.queue_entries
    where access_token = p_token
    limit 1
    for update;
  if not found then
    raise exception 'Ticket not found.';
  end if;
  if v_entry.status not in ('WAITING', 'CALLED') then
    raise exception 'This ticket can no longer be cancelled.';
  end if;

  update public.queue_entries
    set status = 'CANCELLED', cancelled_at = now()
    where id = v_entry.id
  returning * into v_entry;

  insert into public.queue_events (business_id, queue_entry_id, actor_user_id, event_type)
  values (v_entry.business_id, v_entry.id, auth.uid(), 'ENTRY_CANCELLED');

  return jsonb_build_object('id', v_entry.id, 'status', v_entry.status);
end;
$$;

-- Public joins + ticket lookups are anonymous; staff ops need a login.
grant execute on function public.join_queue(uuid, uuid, text, uuid) to anon, authenticated;
grant execute on function public.get_ticket(text) to anon, authenticated;
grant execute on function public.cancel_ticket(text) to anon, authenticated;
grant execute on function public.call_next(uuid) to authenticated;
grant execute on function public.transition_entry(uuid, text) to authenticated;

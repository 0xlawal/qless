-- Qless RLS: multi-tenant isolation (MVP)
-- Run AFTER 0001_initial_schema.sql, once, in the Supabase SQL editor.

-- ---------------------------------------------------------------------------
-- Helper functions (SECURITY DEFINER so policies never recurse)
-- ---------------------------------------------------------------------------

create or replace function public.is_business_member(biz_id uuid)
returns boolean
language sql
security definer
set search_path = public
stable
as $$
  select exists (
    select 1 from public.business_members
    where business_id = biz_id and user_id = auth.uid()
  );
$$;

create or replace function public.business_role(biz_id uuid)
returns text
language sql
security definer
set search_path = public
stable
as $$
  select role from public.business_members
  where business_id = biz_id and user_id = auth.uid()
  limit 1
$$;

create or replace function public.is_business_owner(biz_id uuid)
returns boolean
language sql
security definer
set search_path = public
stable
as $$
  select exists (
    select 1 from public.businesses
    where id = biz_id and owner_id = auth.uid()
  );
$$;

create or replace function public.can_manage_business(biz_id uuid)
returns boolean
language sql
security definer
set search_path = public
stable
as $$
  select public.is_business_owner(biz_id)
    or coalesce(public.business_role(biz_id) in ('owner', 'manager'), false);
$$;

create or replace function public.can_assign_member_role(biz_id uuid, new_role text)
returns boolean
language sql
security definer
set search_path = public
stable
as $$
  select case
    when public.is_business_owner(biz_id) then true
    when public.business_role(biz_id) = 'manager' and new_role = 'staff' then true
    else false
  end;
$$;

-- ---------------------------------------------------------------------------
-- Grants (Supabase API roles need explicit privileges)
-- ---------------------------------------------------------------------------

grant select, insert, update on public.profiles to authenticated;

grant select on public.businesses to anon;
grant select, insert, update, delete on public.businesses to authenticated;

grant select, insert, update, delete on public.business_members to authenticated;

grant select on public.services to anon;
grant select, insert, update, delete on public.services to authenticated;

grant select, insert on public.queue_entries to anon;
grant select, insert, update on public.queue_entries to authenticated;

grant select, insert on public.queue_events to authenticated;

grant usage, select on all sequences in schema public to anon, authenticated;

-- ---------------------------------------------------------------------------
-- profiles: users touch only their own row
-- ---------------------------------------------------------------------------

alter table public.profiles enable row level security;

drop policy if exists "Users manage own profile" on public.profiles;
create policy "Users manage own profile"
  on public.profiles for all to authenticated
  using (id = auth.uid())
  with check (id = auth.uid());

-- ---------------------------------------------------------------------------
-- businesses: public reads active ones; members read their own; owners create
-- ---------------------------------------------------------------------------

alter table public.businesses enable row level security;

drop policy if exists "Active businesses are publicly readable" on public.businesses;
create policy "Active businesses are publicly readable"
  on public.businesses for select to anon, authenticated
  using (is_active = true or public.is_business_member(id));

drop policy if exists "Users can create their own business" on public.businesses;
create policy "Users can create their own business"
  on public.businesses for insert to authenticated
  with check (owner_id = auth.uid());

drop policy if exists "Managers can update business" on public.businesses;
create policy "Managers can update business"
  on public.businesses for update to authenticated
  using (public.can_manage_business(id))
  with check (public.can_manage_business(id));

drop policy if exists "Owners can delete business" on public.businesses;
create policy "Owners can delete business"
  on public.businesses for delete to authenticated
  using (public.is_business_owner(id));

-- ---------------------------------------------------------------------------
-- business_members: own row readable; owners/managers manage the team.
-- Managers may only touch staff rows (enforced on both old and new values).
-- ---------------------------------------------------------------------------

alter table public.business_members enable row level security;

drop policy if exists "Members read own membership, managers read team" on public.business_members;
create policy "Members read own membership, managers read team"
  on public.business_members for select to authenticated
  using (
    user_id = auth.uid()
    or public.can_manage_business(business_id)
  );

drop policy if exists "Managers can add members" on public.business_members;
create policy "Managers can add members"
  on public.business_members for insert to authenticated
  with check (public.can_assign_member_role(business_id, role));

drop policy if exists "Managers can update members" on public.business_members;
create policy "Managers can update members"
  on public.business_members for update to authenticated
  using (
    public.can_manage_business(business_id)
    and (public.is_business_owner(business_id) or role = 'staff')
  )
  with check (public.can_assign_member_role(business_id, role));

drop policy if exists "Managers can remove members" on public.business_members;
create policy "Managers can remove members"
  on public.business_members for delete to authenticated
  using (
    user_id <> auth.uid()
    and (
      public.is_business_owner(business_id)
      or (public.business_role(business_id) = 'manager' and role = 'staff')
    )
  );

-- ---------------------------------------------------------------------------
-- services: active services of active businesses are public (join page needs
-- them); all writes are owner/manager only. Server still enforces queue_open.
-- ---------------------------------------------------------------------------

alter table public.services enable row level security;

drop policy if exists "Services are publicly readable" on public.services;
create policy "Services are publicly readable"
  on public.services for select to anon, authenticated
  using (
    public.is_business_member(business_id)
    or (
      is_active
      and exists (
        select 1 from public.businesses b
        where b.id = services.business_id and b.is_active
      )
    )
  );

drop policy if exists "Managers manage services" on public.services;
create policy "Managers manage services"
  on public.services for all to authenticated
  using (public.can_manage_business(business_id))
  with check (public.can_manage_business(business_id));

-- ---------------------------------------------------------------------------
-- queue_entries: the live board (active statuses) is publicly readable so
-- customers can compute position without an account — display names are
-- customer-chosen, like a deli-counter screen. Full history, inserts of
-- walk-ins and all status changes require membership. Public joins arrive
-- in Phase 3 via a SECURITY DEFINER RPC (idempotency + events), not direct
-- anon inserts of arbitrary rows.
-- ---------------------------------------------------------------------------

alter table public.queue_entries enable row level security;

drop policy if exists "Live queue is publicly readable" on public.queue_entries;
create policy "Live queue is publicly readable"
  on public.queue_entries for select to anon, authenticated
  using (
    public.is_business_member(business_id)
    or (
      status in ('WAITING', 'CALLED', 'SERVING')
      and exists (
        select 1 from public.businesses b
        where b.id = queue_entries.business_id and b.is_active
      )
    )
  );

drop policy if exists "Members add walk-in entries" on public.queue_entries;
create policy "Members add walk-in entries"
  on public.queue_entries for insert to authenticated
  with check (public.is_business_member(business_id));

drop policy if exists "Members update entries" on public.queue_entries;
create policy "Members update entries"
  on public.queue_entries for update to authenticated
  using (public.is_business_member(business_id))
  with check (public.is_business_member(business_id));

-- No delete policy: history is append-only in the MVP.

-- ---------------------------------------------------------------------------
-- queue_events: audit trail, members only (Phase 3 RPC writes ENTRY_CREATED
-- as definer for public joins).
-- ---------------------------------------------------------------------------

alter table public.queue_events enable row level security;

drop policy if exists "Members read audit trail" on public.queue_events;
create policy "Members read audit trail"
  on public.queue_events for select to authenticated
  using (public.is_business_member(business_id));

drop policy if exists "Members write audit trail" on public.queue_events;
create policy "Members write audit trail"
  on public.queue_events for insert to authenticated
  with check (public.is_business_member(business_id));

-- ---------------------------------------------------------------------------
-- Realtime: customers + staff get live queue changes (Phase 4 subscribes).
-- FULL replica identity so updates carry complete row payloads.
-- ---------------------------------------------------------------------------

alter table public.queue_entries replica identity full;

do $$
begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and tablename = 'queue_entries'
  ) then
    alter publication supabase_realtime add table public.queue_entries;
  end if;
end $$;

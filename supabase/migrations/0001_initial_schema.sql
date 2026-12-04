-- Qless initial schema: multi-tenant queue management (MVP)
-- Run with: supabase db push

create extension if not exists "pgcrypto" with schema extensions;

-- Profiles mirror auth.users
create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  full_name text,
  email text,
  created_at timestamptz not null default now()
);

-- Businesses (tenants)
create table public.businesses (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.profiles (id) on delete cascade,
  name text not null,
  slug text not null unique,
  description text,
  category text,
  timezone text not null default 'Africa/Lagos',
  is_active boolean not null default true,
  queue_open boolean not null default true,
  created_at timestamptz not null default now()
);

-- Membership: owner / manager / staff
create table public.business_members (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  role text not null check (role in ('owner', 'manager', 'staff')),
  created_at timestamptz not null default now(),
  unique (business_id, user_id)
);

-- Services offered by a business
create table public.services (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses (id) on delete cascade,
  name text not null,
  description text,
  duration_minutes integer not null check (duration_minutes >= 1 and duration_minutes <= 480),
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

-- Queue entries: the heart of Qless
create table public.queue_entries (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses (id) on delete cascade,
  service_id uuid not null references public.services (id) on delete restrict,
  display_name text not null check (char_length(display_name) between 1 and 60),
  ticket_number text not null,
  access_token text not null unique default encode(extensions.gen_random_bytes(24), 'hex'),
  status text not null default 'WAITING'
    check (status in ('WAITING', 'CALLED', 'SERVING', 'COMPLETED', 'SKIPPED', 'CANCELLED')),
  sequence_number bigint generated always as identity,
  idempotency_key uuid,
  created_at timestamptz not null default now(),
  called_at timestamptz,
  started_at timestamptz,
  completed_at timestamptz,
  cancelled_at timestamptz,
  unique (business_id, ticket_number)
);

create index queue_entries_business_status_seq_idx
  on public.queue_entries (business_id, status, sequence_number);
create index queue_entries_business_created_idx
  on public.queue_entries (business_id, created_at desc);
create index queue_entries_idempotency_idx
  on public.queue_entries (business_id, idempotency_key)
  where idempotency_key is not null;

-- Audit trail for every queue state change
create table public.queue_events (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses (id) on delete cascade,
  queue_entry_id uuid not null references public.queue_entries (id) on delete cascade,
  actor_user_id uuid references public.profiles (id) on delete set null,
  event_type text not null check (event_type in (
    'ENTRY_CREATED', 'CUSTOMER_CALLED', 'SERVICE_STARTED',
    'SERVICE_COMPLETED', 'ENTRY_SKIPPED', 'ENTRY_CANCELLED', 'ENTRY_REQUEUED'
  )),
  created_at timestamptz not null default now()
);

create index queue_events_business_created_idx
  on public.queue_events (business_id, created_at desc);

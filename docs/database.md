# Qless database

Migrations live in `supabase/migrations/` and are applied in order in the
Supabase SQL editor (or `supabase db push`).

| # | File | Contents |
| - | ---- | -------- |
| 1 | `0001_initial_schema.sql` | `profiles`, `businesses`, `business_members`, `services`, `queue_entries`, `queue_events` (+ indexes) |
| 2 | `0002_row_level_security.sql` | RLS policies, SECURITY DEFINER helpers, grants, realtime publication |
| 3 | `0003_queue_rpcs.sql` | `join_queue`, `get_ticket`, `cancel_ticket`, `call_next`, `transition_entry` |
| 4 | `0004_profile_lookup.sql` | `find_profile_by_email` (authenticated-only, revoked from anon) |
| 5 | `0005_appointments.sql` | `business_hours`, `appointments`, `get_availability`, `book_appointment`, `cancel_appointment`, `staff_appointment_update`, realtime |

## Tables

- **profiles** — one row per auth user (`id` = `auth.users.id`), email.
- **businesses** — `name`, unique `slug`, `timezone`, `queue_open`, `is_active`.
- **business_members** — (`business_id`, `user_id`) with role
  `owner | manager | staff`.
- **services** — per business: `name`, `duration_minutes`, `is_active`.
- **queue_entries** — one row per visit: `business_id`, `service_id`,
  `display_name` (1–60 chars, minimal customer data), `status`
  (`WAITING | CALLED | SERVING | COMPLETED | SKIPPED | CANCELLED`),
  lifecycle timestamps (`called_at`, `started_at`, `completed_at`,
  `cancelled_at`), private `access_token`, `idempotency_key`.
- **queue_events** — append-only audit trail per entry (`ENTRY_CREATED`,
  transitions).
- **business_hours** — one row per weekday per business (`day_of_week`
  0=Sunday..6, `open_time`, `close_time`, `is_closed`). Missing row =
  default 09:00–17:00 open.
- **appointments** — BOOKED slots: `service_id`, `display_name`,
  `start_time`, `end_time`, `status`
  (`BOOKED | COMPLETED | CANCELLED | NOSHOW`), private `access_token`.

## Queue RPCs (`0003`)

- `join_queue(p_business_id, p_service_id, p_display_name, p_idempotency_key)`
  — SECURITY DEFINER. Validates business active + queue open + service
  active, idempotent on key, inserts then relabels the ticket number from
  the identity sequence (`Q-NNNN`), writes `ENTRY_CREATED`.
- `get_ticket(p_token)` — returns only that entry's fields + computed
  position/wait. Token-scoped: no enumeration.
- `cancel_ticket(p_token)` — WAITING/CALLED only.
- `call_next(p_business_id)` — `FOR UPDATE SKIP LOCKED`; claims the oldest
  WAITING entry.
- `transition_entry(p_entry_id, p_to_status)` — enforces the transition
  table, stamps lifecycle timestamps, writes events.

## Appointment RPCs (`0005`)

- `get_availability(p_business_id, p_service_id, p_day)` — 15-min-grid
  slots `{start, end, available}` in the business timezone. Defaults
  09:00–17:00 when no hours row; closed day → `[]`. 30-min lead time,
  30-day horizon. Returns no customer names.
- `book_appointment(...)` — takes `pg_advisory_xact_lock` per business,
  revalidates lead time / horizon / hours / overlap, inserts BOOKED.
- `cancel_appointment(p_token)` — customer self-cancel, token-scoped.
- `staff_appointment_update(p_appointment_id, p_to_status)` —
  BOOKED → COMPLETED/CANCELLED/NOSHOW, members only.

Overlap protection is per-service (two staff could still double-book across
services — accepted MVP simplification, documented).

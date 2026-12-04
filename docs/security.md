# Qless security

Threat model: a public-facing queue product. Anyone with a link can join;
customers must never see each other's private data, one business must never
see another's, and queue order must be tamper-proof.

## Tenant isolation

- Every tenant-scoped table carries `business_id`; RLS policies scope all
  reads/writes to `is_business_member(business_id)`.
- SECURITY DEFINER helpers (`is_business_member`, `business_role`,
  `is_business_owner`, `can_manage_business`, `can_assign_member_role`)
  avoid policy recursion.
- Server code double-checks with `requireMembership` / `requireManager`,
  which 404 non-members (not 403 — no existence leak).

## Customer data minimisation

- Join collects a display name only (1–60 chars). No account, no email, no
  phone.
- Live queue rows expose `display_name` for WAITING/CALLED/SERVING only;
  members read full history.
- Ticket and booking access is token-scoped (`get_ticket`, `cancel_ticket`,
  `cancel_appointment`): a random 24-byte hex token, no enumeration.
- `get_availability` returns slot times only — never customer names.
- `find_profile_by_email` is authenticated-only and revoked from anon so
  team invites can't be used to enumerate registered emails.

## Queue integrity

- State transitions are enforced in Postgres (`transition_entry`,
  appointment RPCs) and mirrored in TypeScript. Clients can't skip states.
- `call_next` uses `FOR UPDATE SKIP LOCKED` — concurrent staff can't claim
  the same customer.
- Joins are idempotent on client-generated keys; the ticket number comes
  from the identity sequence, never the client.
- Booking uses `pg_advisory_xact_lock` per business + overlap recheck, so
  two customers can't take the same slot.

## Auth & session

- Supabase Auth (email/password). Session refresh in `proxy.ts` via
  `updateSession()`; server components use the cookie-backed client.
- `SUPABASE_SERVICE_ROLE_KEY` is server-side only and never committed
  (`.env*` git-ignored, `.env.example` carries blanks). The repo currently
  doesn't use the service-role key anywhere — all privileged work goes
  through SECURITY DEFINER RPCs.

## What security is NOT yet (pre-launch gaps)

- No rate limiting on public RPCs (join/booking) — add before paid launch.
- No abuse controls on display names (profanity/length is bounded at 60,
  but no filtering).
- No audit log viewer for suspicious staff activity (events exist in
  `queue_events`, just no UI).
- No automated backups / point-in-time recovery check beyond Supabase
  defaults — verify before real businesses depend on it.

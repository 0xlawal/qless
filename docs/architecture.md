# Qless architecture

Next.js 16 (App Router) + Supabase (Postgres + Auth + Realtime). One
deployable, no separate backend process.

## Request paths

| Flow | Path |
| ---- | ---- |
| Browser session refresh | `src/proxy.ts` → `updateSession()` in `src/lib/supabase/middleware.ts` |
| Authenticated server work | `src/lib/supabase/server.ts` (`createClient`, cookie-backed) |
| Client-side reads/RPCs | `src/lib/supabase/client.ts` |
| Route protection | `src/lib/auth.ts`: `requireUser`, `requireMembership` (404s non-members), `requireManager` |

Next 16 convention: `src/proxy.ts` replaces `middleware.ts`.

## Key routes

- `/` — marketing homepage.
- `/login`, `/signup` — `(auth)` group.
- `/dashboard` — business list + creation (`slugify` + random 6-char suffix, retry on `23505`).
- `/dashboard/[businessId]` — services, team, QR, queue toggle, hours.
- `/dashboard/[businessId]/queue` — staff board (realtime + 10s poll fallback).
- `/dashboard/[businessId]/analytics` — server-computed aggregates, Recharts client charts.
- `/dashboard/[businessId]/appointments` — staff board for BOOKED appointments.
- `/queue/[slug]` — public join (idempotent, no account).
- `/book/[businessSlug]` — public appointment booking (availability RPC → book RPC).
- `/ticket/[token]` — live ticket (per-entry realtime subscription + 15s poll fallback).

## Invariants (enforced server-side, never trusted to the client)

- FIFO ordering; server-assigned sequence; position is **computed**, never stored.
- State transitions follow a fixed table, mirrored in TS (`queue-service.ts`)
  and Postgres (`transition_entry`, booking/appointment RPCs). Invalid
  transitions are rejected.
- Wait estimates are approximate (durations of entries ahead, single-server).
- `call_next` runs in a transaction with `FOR UPDATE SKIP LOCKED` so two
  staff can't claim the same customer.
- Duplicate joins are guarded by idempotency keys.

## Pure logic

`src/services/queue-service.ts` holds the framework-free queue engine
(`canTransition`, `getPosition`, `estimateWaitingMinutes`, `nextEligible`,
`formatTicketNumber`). Unit-tested in `tests/unit/queue-service.test.ts`.

## Realtime strategy

`queue_entries` and `appointments` are in the `supabase_realtime`
publication with `replica identity full`. Every realtime subscription has a
poll fallback (`visibilitychange` refetch too), because RLS can hide a row
after its final transition so the last event may never arrive.

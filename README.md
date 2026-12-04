# Qless

**Join the queue. Know your place. Spend your waiting time better.**

Qless is a digital queue and appointment management platform for small and
medium-sized service businesses — barbershops, salons, repair shops, clinics
(admin queues only), offices. Customers scan a QR code, join from their phone,
and watch their position update live. Staff run the whole queue from one
dashboard.

> Status: **MVP feature-complete.** Walk-in queues, live tickets, staff
> board, team invites, analytics, appointments and business hours are all
> implemented and verified against Supabase. Current work is hardening +
> launch (metadata, error pages, docs, licence, production deploy).

## Features

| Area | Status |
| ---- | ------ |
| Marketing homepage | ✅ Basic version |
| Auth (signup/login, session refresh) | ✅ Done |
| Business onboarding + services + queue open/pause | ✅ Done |
| RLS multi-tenant isolation | ✅ Policy (apply `0002_row_level_security.sql` in Supabase) |
| Queue engine (ordering, transitions, positions) | ✅ Pure logic + unit tests |
| Queue RPCs (join, call-next, transitions, ticket, cancel) | ✅ Apply `0003_queue_rpcs.sql` in Supabase |
| Public join page (`/queue/[slug]`) | ✅ Done (idempotent joins) |
| Live customer ticket (`/ticket/[token]`) | ✅ Done (realtime + poll fallback) |
| Employee live-queue board | ✅ Done (call-next, serve, complete, skip, walk-ins, stats) |
| Team invites (staff/manager by email) | ✅ Done (apply `0004_profile_lookup.sql` in Supabase) |
| Printable shop QR code | ✅ Done (on business page) |
| Analytics dashboard (14-day volume, waits, peak hours, services) | ✅ Done |
| Business hours editor | ✅ Done |
| Appointments (booking + staff board) | ✅ Done (apply `0005_appointments.sql` in Supabase) |

## Database setup

Apply migrations in order in the Supabase SQL editor (or
`supabase db push`):

1. `supabase/migrations/0001_initial_schema.sql`
2. `supabase/migrations/0002_row_level_security.sql` — multi-tenant RLS,
   public reads for the live board, audit trail, realtime publication.
3. `supabase/migrations/0003_queue_rpcs.sql` — join, call-next, transitions,
   ticket lookup, cancel.
4. `supabase/migrations/0004_profile_lookup.sql` — `find_profile_by_email`
   for team invites (revoked from anon).
5. `supabase/migrations/0005_appointments.sql` — business hours,
   appointments, availability/booking RPCs, realtime publication.

## Tech stack

Next.js 16 (App Router) · TypeScript · Tailwind CSS 4 · Supabase
(Postgres + Auth + Realtime) · Zod · Vitest.

## Getting started

```powershell
git clone https://github.com/0xlawal/qless.git
cd qless
npm install
cp .env.example .env.local   # fill in Supabase keys
npm run dev
```

Database: apply migrations `0001`–`0005` in order (see Database setup
above) via `supabase db push` or the Supabase SQL editor.

## Environment variables

See [.env.example](.env.example). `SUPABASE_SERVICE_ROLE_KEY` is
server-side only — never expose it to the browser.

## Testing

```powershell
npm test        # unit tests (queue engine)
npm run lint
npm run build
```

## Queue rules (the important bit)

- FIFO within a business queue, server-assigned sequence numbers.
- States: `WAITING → CALLED → SERVING → COMPLETED`, with `SKIPPED` /
  `CANCELLED` branches. Invalid transitions are rejected server-side.
- Position is **computed**, never stored: eligible entries ahead + 1.
- Wait estimates are approximate (sum of durations ahead, single-server).
- `callNext` must run in a transaction with row locking so two staff
  can't claim the same customer. Duplicate joins guarded by idempotency keys.

## Roadmap

Phase 1 foundation → Phase 2 business setup → Phase 3 queue engine →
Phase 4 customer UI → Phase 5 employee dashboard → Phase 6 analytics +
appointments → Phase 7 hardening + launch. See `docs/` for architecture,
database, API, security and deployment notes.

## Licence

MIT — see [LICENSE](LICENSE).

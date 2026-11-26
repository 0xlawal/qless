# Qless

**Join the queue. Know your place. Spend your waiting time better.**

Qless is a digital queue and appointment management platform for small and
medium-sized service businesses — barbershops, salons, repair shops, clinics
(admin queues only), offices. Customers scan a QR code, join from their phone,
and watch their position update live. Staff run the whole queue from one
dashboard.

> Status: **MVP in active development** (Phase 1 — foundation). Core queue
> engine, realtime tickets and dashboard are being built milestone by
> milestone. Anything not yet implemented is marked as such below — no
> exaggerated claims.

## Features

| Area | Status |
| ---- | ------ |
| Marketing homepage | ✅ Basic version |
| Auth (Supabase) | ⬜ Wiring next (Phase 1) |
| Business onboarding + services | ⬜ Phase 2 |
| Queue engine (ordering, transitions, positions) | ✅ Pure logic + unit tests |
| Public join page + tickets | ⬜ Phase 4 (route stubs exist) |
| Employee live-queue dashboard | ⬜ Phase 5 (stub exists) |
| Analytics + appointments | ⬜ Phase 6 |

## Tech stack

Next.js 16 (App Router) · TypeScript · Tailwind CSS 4 · Supabase
(Postgres + Auth + Realtime) · Zod · React Hook Form · Vitest.

## Getting started

```powershell
git clone https://github.com/0xlawal/qless.git
cd qless
npm install
cp .env.example .env.local   # fill in Supabase keys
npm run dev
```

Database: apply `supabase/migrations/0001_initial_schema.sql`
(`supabase db push` or run it in the Supabase SQL editor).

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
appointments → Phase 7 hardening + launch. See `docs/` (coming) for
architecture, database, API and security notes.

## Licence

MIT (to be added).

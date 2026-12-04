# Qless deployment

Qless is one Next.js app + one Supabase project. No separate backend
process, no background workers.

## 1. Supabase project

1. Create a project at [supabase.com](https://supabase.com) (any region
   close to your users).
2. Open the **SQL editor** and run the migrations in `supabase/migrations/`
   **in order**, pasting one file at a time:
   1. `0001_initial_schema.sql` — tables, enums, indexes.
   2. `0002_row_level_security.sql` — multi-tenant RLS, audit trail,
      realtime publication.
   3. `0003_queue_rpcs.sql` — join, call-next, transitions, ticket lookup,
      cancel.
   4. `0004_profile_lookup.sql` — `find_profile_by_email` for team invites.
   5. `0005_appointments.sql` — business hours, appointments,
      availability/booking RPCs.
3. Verify each file ran without errors before pasting the next. The order
   matters: later files depend on earlier tables, policies and helpers.

## 2. Auth URL configuration

In Supabase Dashboard → **Authentication → URL Configuration**:

- **Site URL**: your production URL, e.g. `https://qless.vercel.app`.
- **Redirect URLs**: add your production URL (and `http://localhost:3000`
  for local dev). Auth callbacks land back on `/dashboard`, so the exact
  origin must be allow-listed or login redirects fail.

## 3. Host the Next.js app (Vercel)

1. Push `main` to GitHub and **Import** the repo in Vercel.
2. Framework preset: Next.js. No custom build command needed
   (`npm run build`, output is standard).
3. Add these **environment variables** (Production + Preview):

   | Variable | Value |
   | -------- | ----- |
   | `NEXT_PUBLIC_SUPABASE_URL` | Supabase project URL (`https://xyzcompany.supabase.co`) |
   | `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Supabase **publishable/anon** key (never the service-role key) |
   | `NEXT_PUBLIC_APP_URL` | Your production URL, e.g. `https://qless.vercel.app` (used for metadata + QR links) |

4. Deploy. First build should take ~1–2 minutes.

> Any host that runs `next start` works (Railway, Render, Fly, a VPS).
> The only requirements are: Node 20+, the three env vars above, and a
> public URL the Supabase Auth redirect list knows about.

## 4. Production smoke test

Do this once after deploy, in order — it exercises every critical path:

1. **Sign up** a fresh account (or log in).
2. **Create a business** from `/dashboard`.
3. **Add a service** (name + duration) in the business settings.
4. Open the **queue page** and scan/show the **QR code**; join the queue
   from a phone browser or an incognito window (no login needed).
5. From the staff **queue board**, press **Call next** — the public
   ticket page should update live without refresh.
6. Open `/book/<slug>` and **book an appointment** for tomorrow; confirm
   it appears on the staff appointments board.

If step 5's ticket does not update live, Realtime is the suspect: check
that the tables are in the `supabase_realtime` publication (migration
`0002`/`0005` handle this) and that the browser has a websocket
connection (the ticket page shows "Live" vs "Reconnecting…").

## 5. Operational notes

- **Keys**: only the publishable/anon key ever leaves the server — it is
  embedded in the client bundle by design. All write authority lives in
  Postgres RLS + `SECURITY DEFINER` RPCs (see `docs/security.md`). The
  service-role key is never used by the app; keep it in the Supabase
  dashboard only. If a key was ever pasted into chat, email, or a public
  repo, **rotate it** in Supabase Dashboard → Settings → API.
- **RLS re-check after schema changes**: any new table must get RLS
  enabled and policies before it serves traffic; any new RPC must set
  `search_path` and re-validate the caller's membership. See
  `docs/security.md` for the checklist.
- **Backups**: Supabase daily backups are automatic on paid plans. Before
  launch, confirm your plan's backup/point-in-time-recovery window in
  Dashboard → Settings → Backups.
- **Known pre-launch gaps** (documented honestly, not blockers for a
  pilot): no public rate limiting on join/book RPCs, no profanity filter
  on public display names, analytics buckets in UTC. See `docs/security.md`.

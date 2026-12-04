# Qless deployment (split: Vercel frontend + Render backend + Supabase)

Three pieces: **Next.js frontend** (Vercel) → **Express API** (`backend/`,
Render) → **Supabase** (Postgres + Auth + Realtime). Supabase owns all data
and auth; Render is a thin JWT-forwarding API — it never bypasses RLS and
never proxies websockets (browsers talk Realtime to Supabase directly).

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
6. `0006_rpc_hardening.sql` — search_path + display-name guard.
3. Verify each file ran without errors before pasting the next. The order
matters: later files depend on earlier tables, policies and helpers.

## 2. Backend on Render (`backend/`)

1. Push `main` to GitHub.
2. Render Dashboard → New → **Web Service** → select the repo, set
**Root Directory** to `backend`.
3. Build: `npm ci && npm run build` · Start: `npm start` · Health check
path: `/health`.
4. Environment variables:

| Variable | Value |
| -------- | ----- |
| `SUPABASE_URL` | Supabase project URL |
| `SUPABASE_ANON_KEY` | Supabase **publishable/anon** key (never service-role) |
| `FRONTEND_URL` | Your Vercel URL, e.g. `https://qless.vercel.app` (CORS allow-list, comma-separated for more) |
| `PORT` | Set by Render automatically (defaults to `4000` locally) |

5. Deploy and note the URL, e.g. `https://qless-backend.onrender.com`.
Sanity check: `GET /health` returns `{"ok":true}`.

## 3. Frontend on Vercel (repo root)

1. Import the repo in Vercel. Framework preset: Next.js. Root directory:
repo root (`.`), **not** `backend`.
2. Environment variables (Production + Preview):

| Variable | Value |
| -------- | ----- |
| `NEXT_PUBLIC_SUPABASE_URL` | Same Supabase project URL |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Same publishable/anon key |
| `NEXT_PUBLIC_APP_URL` | Your Vercel URL, e.g. `https://qless.vercel.app` (metadata + QR links) |
| `NEXT_PUBLIC_API_URL` | Your Render URL, e.g. `https://qless-backend.onrender.com` (no trailing slash) |

3. Deploy. First build should take ~1–2 minutes.

## 4. Auth URL configuration (Supabase)

In Supabase Dashboard → **Authentication → URL Configuration**:

- **Site URL**: your Vercel URL, e.g. `https://qless.vercel.app`.
- **Redirect URLs**: add your Vercel URL (and `http://localhost:3000`
for local dev). Auth callbacks land back on `/dashboard`, so the exact
origin must be allow-listed or login redirects fail.

## 5. Local dev (both halves)

```powershell
# Terminal 1 — backend (:4000)
cd backend
cp .env.example .env   # fill in SUPABASE_URL, SUPABASE_ANON_KEY, FRONTEND_URL=http://localhost:3000
npm install
npm run dev

# Terminal 2 — frontend (:3000)
cp .env.example .env.local  # fill in Supabase keys + NEXT_PUBLIC_API_URL=http://localhost:4000
npm install
npm run dev
```

## 6. Production smoke test

Do this once after both deploys, in order — it exercises every critical path:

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

## 7. Operational notes

- **Keys**: only the publishable/anon key is used — in the browser bundle
(by design) and in the backend as the base for per-request user-scoped
clients. All write authority lives in Postgres RLS + `SECURITY DEFINER`
RPCs (see `docs/security.md`). The backend never holds or needs the
service-role key. If a key was ever pasted into chat, email, or a public
repo, **rotate it** in Supabase Dashboard → Settings → API.
- **RLS re-check after schema changes**: any new table must get RLS
enabled and policies before it serves traffic; any new RPC must set
`search_path` and re-validate the caller's membership; add the matching
Express route + frontend caller. See `docs/security.md`.
- **CORS**: the backend only accepts `FRONTEND_URL` origins. Adding a
preview domain? Append it comma-separated and redeploy Render.
- **Backups**: Supabase daily backups are automatic on paid plans. Before
launch, confirm your plan's backup/point-in-time-recovery window in
Dashboard → Settings → Backups.
- **Known pre-launch gaps** (documented honestly, not blockers for a
pilot): no public rate limiting on join/book RPCs, no profanity filter
on public display names, analytics buckets in UTC. See `docs/security.md`.

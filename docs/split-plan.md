# Qless Split Plan — Frontend (Vercel) + Backend (Render) + Supabase (DB/Auth/Realtime)

## 0. Inventory (done)
- Frontend UI: `src/app/**`, `src/components/**`, `src/lib/supabase/client.ts`
- Backend logic today: 7 server-action files + 6 Supabase RPC migrations + `queue-service.ts` + `validation/queue.ts`
- Supabase stays as DB/Auth/Realtime. Render does NOT replace Supabase — it hosts a thin API in front of it.

## 1. Backend scaffold (`backend/`)
- Express + TypeScript, `GET /health`, JSON body, CORS restricted to `FRONTEND_URL`
- Env: `SUPABASE_URL`, `SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, `FRONTEND_URL`, `PORT`
- Scripts: `dev (tsx)`, `build (tsc)`, `start (node dist/index.js)`

## 2. Auth middleware
- Client sends `Authorization: Bearer <supabase JWT>`
- Backend `auth.getUser(token)` → `req.user`, then per-request Supabase client with that JWT so **RLS still enforces** (no service_role bypass for member data)
- Public routes (`/api/public/*`, `/health`) skip auth

## 3. Port pure logic (no drift)
- Copy `queue-service.ts` → `backend/src/queue-service.ts`
- Copy zod schemas → `backend/src/validation.ts`
- Transition table must match `0003` RPC + TS — single source of truth, tested

## 4. API endpoints (mirrors today's server actions 1:1)
| Method | Path | From |
|---|---|---|
| POST | `/api/businesses` | `dashboard/actions.ts` |
| POST/PATCH/DELETE | `/api/businesses/:id/services...` + `/queue-toggle` | `[businessId]/actions.ts` |
| GET | `/api/businesses/:id/snapshot` | `queue/actions.ts:getQueueSnapshot` |
| POST | `/api/businesses/:id/call-next`, `/entries/:e/transition`, `/walk-in` | `queue/actions.ts` |
| GET/PATCH | `/api/businesses/:id/appointments`, `/appointments/:a` | `appointments/actions.ts` |
| GET/POST/DELETE | `/api/businesses/:id/team`, `/invite`, `/members/:u` | `team-actions.ts` |
| PUT | `/api/businesses/:id/hours` | `hours-actions.ts` |
| GET | `/api/businesses/:id/analytics` | `analytics/actions.ts` |
| Public | `GET /api/public/by-slug/:slug`, `POST /api/public/join`, `GET /api/public/availability`, `POST /api/public/book`, `GET /api/public/ticket/:t`, `POST /api/public/ticket/:t/cancel` | `queue/[slug]`, `book`, `ticket` |

## 5. Frontend rewiring (Vercel)
- New `src/lib/api-server.ts` (server actions → fetch backend with user JWT from cookies) + `src/lib/api-client.ts` (browser → fetch backend with session JWT)
- Server actions keep **same exported signatures** — internals become HTTP calls. Zero UI file changes needed beyond imports.
- Realtime + Auth stay direct to Supabase (browser). Backend never proxies websockets.
- `NEXT_PUBLIC_API_URL=https://<render>.onrender.com`, `NEXT_PUBLIC_SUPABASE_*` unchanged

## 6. Config + deploy
- `backend/render.yaml` (web service, `npm ci && npm run build`, `npm start`, health `/health`)
- Vercel: root = repo, `NEXT_PUBLIC_API_URL` set, redeploy
- Supabase: add Vercel URL to Auth redirect allow-list. No SQL changes needed (0001-0006 already cover RPCs).

## Recheck x3
1. **Auth/RLS**: backend forwards user JWT per-request, re-checks membership in SQL/RPC — staff can't touch other businesses. Public join/book stay anon via RPC grants. PASS.
2. **No realtime break**: browser Supabase subscriptions untouched (`ticket-view`, `queue-board`, `appointments/board`). Backend is request/response only. Poll fallbacks stay. PASS.
3. **Env/CORS/contract**: frontend `NEXT_PUBLIC_API_URL` ↔ backend `FRONTEND_URL` CORS pair; zod validates both sides; idempotency keys + transition table duplicated in TS+SQL stay in sync; health check + friendly errors preserved. PASS.

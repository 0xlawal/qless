# Qless backend (Render)

Thin Express API in front of Supabase. Postgres RLS + `SECURITY DEFINER`
RPCs remain the source of truth — the backend forwards the caller's
Supabase JWT per request so membership checks enforce exactly as they do
for the Next.js app. No service-role key, no websocket proxying
(Realtime stays browser → Supabase direct).

## Run locally

```sh
cd backend
cp .env.example .env   # fill in values
npm install
npm run dev            # :4000
```

## Deploy (Render)

1. Push to GitHub.
2. Render Dashboard → New → Web Service → select repo, root directory `backend`.
3. Build: `npm ci && npm run build` · Start: `npm start` · Health: `/health`.
4. Env: `SUPABASE_URL`, `SUPABASE_ANON_KEY`, `FRONTEND_URL=https://<your-vercel-app>.vercel.app`.

## Endpoints

| Method | Path |
|---|---|
| GET | `/health` |
| POST / GET | `/api/businesses` |
| GET / POST queue-toggle | `/api/businesses/:id`, `/queue-toggle` |
| POST / PATCH / DELETE | `/api/businesses/:id/services...` |
| GET snapshot / POST call-next / walk-in / entries transition | `/api/businesses/:id/...` |
| GET / PATCH | `/api/businesses/:id/appointments...` |
| GET / POST invite / DELETE members | `/api/businesses/:id/team...` |
| PUT | `/api/businesses/:id/hours` |
| GET | `/api/businesses/:id/analytics` |
| Public | `/api/public/by-slug/:slug`, `/join`, `/availability`, `/book`, `/ticket/:token`, `/ticket/:token/cancel` |

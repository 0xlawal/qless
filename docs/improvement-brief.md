# Qless — Improvement Brief

**Status:** proposal, not started
**Baseline:** live at `qless-snowy.vercel.app`, commit `04adfb2`
**Review score:** 7.5/10 engineering, 6.6/10 average across 100 simulated buyer personas

---

## 1. The problem in one paragraph

Qless works, but a stranger landing on the homepage cannot *try* it, cannot see
what it *costs*, and cannot tell whether it was built for *their* kind of shop.
Every persona that scored below 7 failed for one of those three reasons — not
because the product is weak, but because the page asks them to sign up before
it has earned it. The engineering is ahead of the marketing surface.

---

## 2. Findings, ranked by leverage

| # | Problem | Evidence | Personas hurt |
|---|---|---|---|
| 1 | No way to try without an account | `/dashboard` → `/login`; no public demo queue | 15 walk-in, 12 booker, 18 barber |
| 2 | No pricing page | no `/pricing` route | 18 barber, 14 salon, 10 repair |
| 3 | Product reads generic, not profession-specific | `category` is free text, stored, **never read by any UI** | 12 clinic, 14 salon, 10 repair |
| 4 | No rate limiting on public join | 20 rapid POSTs to `/api/public/join`, all processed | trust / abuse |
| 5 | Missing security headers | only HSTS; no CSP, `X-Frame-Options`, `X-Content-Type-Options`, `Referrer-Policy` | 4 skeptic |
| 6 | No `robots.txt` / `sitemap.xml` | both 404 | discoverability |
| 7 | No OG image | `og:image` absent — shared links render bare | all |
| 8 | No privacy policy / terms | no route | 12 clinic, 4 skeptic |
| 9 | Default Next 404 | unbranded | polish |

---

## 3. The profession question — does it scatter the project?

**No, if scoped correctly.** The data already exists: `businesses.category` is
captured at onboarding (`create-business-form.tsx:27`) and validated
(`validation.ts:19`). It is simply never used. This is a *read* problem, not a
*model* problem.

**Scoped version (safe, ~1 day):**

1. Turn the free-text category input into a fixed select:
   `barbershop | salon | clinic | repair | other`.
2. Add one file, `src/lib/vocabulary.ts`, mapping category → labels:
   - barbershop → "chair", "cut", "walk-ins"
   - salon → "stylist", "appointment", "bookings"
   - clinic → "practitioner", "visit", "patients"
   - repair → "technician", "job", "drop-offs"
3. Read it in three places only: onboarding copy, the public queue page, and
   the dashboard nav labels.

**What would scatter it (do not do):** per-category database tables, separate
queue logic per vertical, or per-category dashboards. The queue engine is
vertical-agnostic and should stay that way. Vocabulary is a presentation layer.

**Migration cost:** one `check` constraint on `category` plus a backfill of
existing rows to `other`. No table changes, no RPC changes, no RLS changes.

---

## 4. Recommended order

| Phase | Work | Effort | Unblocks |
|---|---|---|---|
| A | Security headers + rate limit + `robots.txt`/`sitemap.xml` | 2–3 h | launch safety |
| B | Public demo queue (no account, seeded, resets hourly) | 1 day | personas 1, 5, 6 |
| C | Pricing page | 3–4 h | personas 1, 2, 4 |
| D | Profession vocabulary (scoped above) | 1 day | personas 2, 3, 4 |
| E | OG image + branded 404 + privacy/terms | 3 h | polish, trust |

Phase A is pure hardening — no user-visible change, no risk. Phase B is the
single highest-conversion item and the only one that requires new backend
surface (a seeded demo business + a reset job).

---

## 5. What I would not do yet

- Real payments. Pricing page first, billing later — nobody has asked to pay.
- Per-vertical feature branching. See §3.
- A marketing site separate from the app. One repo, one deploy, still correct.

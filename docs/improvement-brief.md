# Qless — Improvement Brief

**Status:** proposal, not started
**Baseline:** live at `qless-snowy.vercel.app`, commit `04adfb2`
**Review score:** 7.5/10 engineering, 6.6/10 average across 100 simulated buyer personas

---

## 1. The problem in one paragraph

Qless works, but a stranger landing on the homepage cannot *try* it and cannot
tell whether it was built for *their* kind of shop. Worse, the headline promises
something the product does not do. Every persona that scored below 7 failed for
one of those reasons — not because the product is weak, but because the page
asks them to sign up before it has earned it. The engineering is ahead of the
marketing surface.

---

## 2. Findings, ranked by leverage

| # | Problem | Evidence | Personas hurt |
|---|---|---|---|
| 1 | **Headline claims SMS that does not exist** | `page.tsx:35` "We text you when it's your turn"; zero SMS code in `src/` or `backend/src/` | all — trust |
| 2 | No way to try without an account | `/dashboard` → `/login`; no public demo queue | 15 walk-in, 12 booker, 18 barber |
| 3 | Product reads generic, not profession-specific | `category` is free text, stored, **never read by any UI** | 12 clinic, 14 salon, 10 repair |
| 4 | No rate limiting on public join | 20 rapid POSTs to `/api/public/join`, all processed | trust / abuse |
| 5 | Missing security headers | only HSTS; no CSP, `X-Frame-Options`, `X-Content-Type-Options`, `Referrer-Policy` | 4 skeptic |
| 6 | No `robots.txt` / `sitemap.xml` | both 404 | discoverability |
| 7 | No OG image | `og:image` absent — shared links render bare | all |
| 8 | No privacy policy / terms | no route | 12 clinic, 4 skeptic |
| 9 | Default Next 404 | unbranded | polish |
| 10 | `.env.example` is gitignored | `.gitignore:36` `.env*` matches it — cannot be committed | onboarding |

**Pricing is out of scope.** Deliberately dropped: it is a marketing surface,
not the product, and it pulls focus from the queue itself.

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
| A | Remove the false SMS claim; replace with an interactive sample queue that shows ticket progress without creating a real booking | 4–6 h | all — trust, personas 1, 5, 6 |
| B | Security headers, `robots.txt`, sitemap, safer site-URL fallback | 2–3 h | launch safety |
| C | Optional service price labels — owner sets, customer sees when joining or booking. **Qless displays the price only; it never takes payment.** | 4–6 h | personas 1, 2, 4 |
| D | Profession vocabulary (scoped above) | 1 day | personas 2, 3, 4 |
| E | Homepage loads locally without Supabase credentials; commit `.env.example` (fix the `.gitignore` rule); update vulnerable dependencies | 2–3 h | developer onboarding |
| F | OG image, branded 404, privacy/terms | 3 h | polish, trust |

Phase A is the only one that fixes a *false statement* — it should go first
regardless of what else is scheduled. Phase C is display-only by design: adding
a price field is a schema change, but adding payments is not in scope and would
scatter the project.

---

## 5. What I would not do yet

- **Pricing page.** Dropped by decision — it is not the major thing.
- **Real payments.** Phase C shows a price; it never charges one.
- Per-vertical feature branching. See §3.
- A marketing site separate from the app. One repo, one deploy, still correct.

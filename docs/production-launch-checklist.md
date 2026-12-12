# Production launch checklist (T10.5)

Maps each **T10.5** acceptance item from `docs/tasks.md` to **who completes it**, **how to verify**, and **status guidance**. The app repository cannot mark production infrastructure “done” without your accounts; use this as the launch gate.

**Legend**

| Status | Meaning |
|--------|---------|
| `repo` | Delivered in this codebase (routes, docs, CI, code constraints) |
| `ops` | Requires human action in Vercel, Neon, Cloudflare, Mux, Twilio, DNS, legal, etc. |
| `verify-prod` | Must be confirmed on the live production URL after deploy |

---

## T10.5 criteria

| # | Criterion | Owner | Status guidance | How to verify |
|---|-----------|--------|-----------------|---------------|
| 1 | Production domain configured with HTTPS | **ops** | Point DNS to Vercel; enable TLS (automatic on Vercel). | Browser shows valid HTTPS; no certificate warnings. |
| 2 | Production Postgres provisioned; migrations applied | **ops** | Create Neon/Supabase project; set `DATABASE_URL` + `DATABASE_URL_UNPOOLED` in Vercel; run `npx prisma migrate deploy`. | App loads; admin sign-in works; `\dt` or Prisma Studio shows schema. |
| 3 | Production R2 bucket; production Mux account | **ops** | Private R2 bucket + API keys; Mux access tokens + webhook URL to production. | Product image upload + signed URL; video upload completes; playback works. |
| 4 | A2P 10DLC registration completed; Twilio number active | **ops** | Register brand/campaign; assign number; set `TWILIO_*` and webhook `POST /api/sms/webhooks/twilio`. | Real SMS delivered; STOP/HELP replies processed. |
| 5 | Environment variables set in Vercel | **ops** + **repo** | Copy from `.env.example`; use strong secrets; never use demo defaults in prod. | Vercel env audit; app behavior matches (real SMS/media, not mocks). |
| 6 | Sentry (or equivalent) error monitoring | **ops** (+ optional **repo** wiring) | Create Sentry project; set `SENTRY_DSN` when SDK is integrated. Today: configure at Vercel/log drains or add SDK in a follow-up — **still required for launch gate**. | Test error appears in Sentry (or chosen tool) from production. |
| 7 | Backup strategy: daily Postgres backups, R2 versioning | **ops** | Enable Neon PITR/backups or Supabase backups; enable R2 object versioning on media bucket. | Restore drill documented in `docs/production-runbook.md`. |
| 8 | Terms of Service and Privacy Policy published (legal review done) | **ops** + **repo** | **repo:** `/terms`, `/privacy` stub pages with placeholder banner. **ops:** counsel replaces copy; remove placeholder when approved. | Public URLs load; counsel sign-off recorded; no placeholder banner at launch. |
| 9 | Founder recovery backup documented | **repo** + **ops** | **repo:** `docs/production-runbook.md` § Founder recovery. **ops:** second admin promoted; both read runbook. | Backup admin can sign in to `/admin`; founder confirms handoff plan. |
| 10 | Runbook: restore DB, rotate secrets, promote/demote admin, transfer founder | **repo** | `docs/production-runbook.md` | Team walkthrough; links in `README.md`. |
| 11 | All T10.1–T10.4 pass on **production** | **verify-prod** | Re-run mobile, PWA, security, and seed/smoke expectations on prod URL — not only CI on PRs. | See sub-checklists below. |

**T10.5 verification (full):** On production — sign up as member, order from producer, receive SMS, mark picked up, leave feedback (`docs/tasks.md`).

---

## T10.1–T10.4 on production (criterion 11)

Run these against **production** (or a prod-like staging URL with real Twilio/R2/Mux) before calling launch complete.

### T10.1 — Mobile performance and accessibility

| Item | Owner | Notes |
|------|--------|------|
| Lighthouse mobile ≥85 on key routes | **verify-prod** | Use `npm run seed:lighthouse` + `lighthouse:ci` against prod URLs or run Lighthouse in Chrome on prod. |
| LCP, touch targets, a11y | **repo** + **verify-prod** | CI enforces patterns in repo; manual screen reader pass on prod flows. |

### T10.2 — PWA

| Item | Owner | Notes |
|------|--------|------|
| manifest, service worker, installability | **repo** + **verify-prod** | Install from prod URL on iOS Safari / Android Chrome. |
| Offline shell | **verify-prod** | Airplane mode shows offline message. |

### T10.3 — Security

| Item | Owner | Notes |
|------|--------|------|
| HTTPS, HSTS, CSP, cookies, IDOR tests | **repo** + **verify-prod** | Vercel provides HTTPS; security headers from app middleware — confirm on prod with securityheaders.com or browser devtools. |
| `CRON_SECRET` set | **ops** | Required in production (`src/lib/api/cron-auth.ts`). |

### T10.4 — Seed / demo

| Item | Owner | Notes |
|------|--------|------|
| Seed script on empty DB | **repo** | `npm run db:seed` — use **only** on pre-launch or dedicated demo DB, not a live member DB. |
| Staging demo | **ops** | Steps in `README.md` § Staging demo. |

---

## Production environment variables (Vercel)

Required for a **full** production experience (no mock SMS/media):

| Variable | Required | Notes |
|----------|----------|--------|
| `DATABASE_URL` | Yes | Pooled |
| `DATABASE_URL_UNPOOLED` | Yes | Migrations / Prisma CLI |
| `AUTH_SECRET` | Yes | `openssl rand -base64 32` |
| `AUTH_TRUST_HOST` | Yes | `true` on Vercel |
| `APP_BASE_URL` | Yes | `https://your-domain` (SMS links) |
| `NEXT_PUBLIC_APP_URL` | Recommended | Fallback for absolute URLs |
| `CRON_SECRET` | Yes | Random; matches cron Authorization header |
| `FOUNDER_*` | Bootstrap | Strong password; change after first login if seeded |
| `R2_*` | Yes (prod media) | Private bucket |
| `MUX_*` | Yes (prod video) | Set `MUX_CORS_ORIGIN` to production origin |
| `TWILIO_*` | Yes (prod SMS) | After A2P approval |
| `SMS_HELP_CONTACT_PHONE` | Recommended | HELP SMS |
| `EMAIL_FROM` | Recommended | Admin notification email |
| `SENTRY_DSN` | Launch gate | When monitoring wired |
| `ENABLE_EMAIL_VERIFICATION` | Optional | Default `false` unless you enable verification |

See `.env.example` for the full list and comments.

---

## External setup order (recommended)

1. **Vercel** — import repo; do not deploy to custom domain until env ready.
2. **Postgres** — provision; add URLs to Vercel; `prisma migrate deploy`; seed founder only if empty (`db:seed` or controlled founder creation).
3. **Secrets** — `AUTH_SECRET`, `CRON_SECRET`, `APP_BASE_URL`.
4. **R2 + Mux** — media pipelines.
5. **Twilio** — number + A2P + webhooks (can follow soft launch with SMS mock in a staging project only).
6. **Cron** — Vercel Cron jobs per `docs/production-runbook.md`.
7. **Domain** — DNS to Vercel; update `APP_BASE_URL` / `MUX_CORS_ORIGIN`.
8. **Legal** — replace `/terms` and `/privacy` content.
9. **Monitoring + backups** — Sentry (or equivalent); Postgres PITR; R2 versioning.
10. **Smoke test** — T10.5 verification script on production.

---

## In-repo deliverables for T10.5 (this task)

| Deliverable | Location |
|-------------|----------|
| Operations runbook | `docs/production-runbook.md` |
| This checklist | `docs/production-launch-checklist.md` |
| Legal page stubs (pending counsel) | `/terms`, `/privacy` |
| Env template | `.env.example` |

**Not claimed:** production is configured, A2P approved, or legal copy finalized.
# community-market

Mobile-first marketplace for a local food community — see `docs/design.md`.

## Setup

```bash
npm install
cp .env.example .env
npm run db:migrate
npm run db:seed
npm run dev
```

### Demo seed and reset (T10.4)

`npm run db:seed` creates a launch-preview dataset: founder admin, one producer (`demo-farm` slug) with three products (food + livestock), one member, one open batch per product, one open bid with a member bid, one skills-wanted entry, and one feedback post. Food SKUs are seeded with `food_fulfillment_kind` (`ready_now` / `made_for_pickup`). Re-running the seed is idempotent.

For v1.17 food fulfillment there is **no in-app migration** for legacy food rows: use **reset + seed** on pre-prod databases (`npm run db:reset` or `npx prisma migrate reset` then `npm run db:seed`).

| Role | Email (default) | Password (default) |
|------|-----------------|---------------------|
| Founder / admin | `founder@community-market.test` | `founder-change-me-12` |
| Demo producer | `demo-producer@community-market.test` | `demo-producer-password-12` |
| Demo member | `demo-member@community-market.test` | `demo-member-password-12` |

Override demo accounts with `DEMO_*` variables in `.env` (see `.env.example`). Founder uses `FOUNDER_*`.

Reset the database and re-seed in one command (local dev; **destructive** — drops all data):

```bash
npm run db:demo-reset
```

### Staging demo (document-only)

You do not need a Vercel account in this repo to follow the steps; deploy uses your own Vercel project and managed Postgres (Neon or Supabase).

1. Create a Vercel project linked to this repo; set **Production** or **Preview** to a staging branch if desired.
2. Provision Postgres; set `DATABASE_URL` (pooled) and `DATABASE_URL_UNPOOLED` (direct) in Vercel.
3. Set `AUTH_SECRET`, `AUTH_TRUST_HOST=true`, and founder/demo credentials via env vars (use strong passwords; do not use `.env.example` defaults in staging).
4. Build command: `npm run build`. After first deploy, run migrations against the staging DB: `npx prisma migrate deploy` (from CI, a one-off job, or your laptop with `DATABASE_URL` pointed at staging).
5. Seed staging: `npm run db:seed` with the same `DATABASE_URL` / `DATABASE_URL_UNPOOLED`.
6. Set `CRON_SECRET` in Vercel **Production** (random string, no newlines). Deploy with the repo’s `vercel.json` — Vercel Cron invokes each listed path on schedule via **POST** and sends `Authorization: Bearer <CRON_SECRET>` automatically (see [Vercel cron docs](https://vercel.com/docs/cron-jobs/manage-cron-jobs#securing-cron-jobs)). Routes validate with `isCronAuthorized` (`src/lib/api/cron-auth.ts`). For manual or external schedulers, send the same header yourself.
7. Optional SMS/media: leave Twilio and R2/Mux unset for mock mode, or add production-like keys for a fuller preview.
8. To wipe staging data: reset the Neon branch or run `npm run db:demo-reset` against the staging URL (only when no real users exist on that database).

### Neon (production / shared dev)

Project is linked via `neon.ts` and `.neon` (gitignored). On your machine:

```bash
npx neon@latest login            # one-time browser auth
npx neon@latest env pull --file .env   # DATABASE_URL + DATABASE_URL_UNPOOLED (Neon standard)
npx prisma migrate deploy
npm run db:seed
```

Use **pooled** `DATABASE_URL` for the Next.js app; **`DATABASE_URL_UNPOOLED`** for Prisma migrations (see `prisma/schema.prisma`). Local dev can set both to the same Postgres URL.

### Product media (T2.3)

Without R2/Mux credentials, the app uses **local media storage** (`.data/media`) and a **Mux mock** upload URL. Set `R2_*` and `MUX_*` in `.env` for real pipelines (see `.env.example`).

**Delivery auth:** `GET /api/media/files/*` serves objects from R2 or local storage. Paths under `products/` are **public** (catalog images). `payment-qr/` and pending `uploads/{personId}/` require the owning member/producer session or an admin role. Object keys are jail-checked on read/write so `..` segments cannot escape the media root.

**Mux webhooks:** Configure Mux to `POST /api/media/webhooks/mux` for `video.asset.ready`. Set `MUX_WEBHOOK_SIGNING_SECRET` to the signing secret from the Mux dashboard; the route verifies the `Mux-Signature` header and is the trusted source for duration/playback metadata in production. Producer `POST …/uploads/{id}/complete` does not accept client `durationSeconds` / `playbackId` / `assetId` when Mux is configured in production — finalize uses the Mux API or the webhook.

**Cron auth:** All `POST /api/cron/*` routes use `isCronAuthorized` (`src/lib/api/cron-auth.ts`). In production (`NODE_ENV` or `VERCEL_ENV`), `CRON_SECRET` is **required**; send `Authorization: Bearer $CRON_SECRET` (Vercel Cron does this automatically when configured).

Orphan cleanup: `npm run media:orphan-cleanup` or `POST /api/cron/media-orphan-cleanup` with `Authorization: Bearer $CRON_SECRET` in production.

Batch lifecycle (batch open/close, bid close at `ends_ts`, order auto-confirm — every minute in production): `npm run batch:lifecycle` or `POST /api/cron/batch-lifecycle` with the same `Authorization: Bearer $CRON_SECRET` header. Producer **mark ready** is `POST /api/batches/{id}/mark-ready` (authenticated producer session).

Bid winner confirmation expiry (every 5 minutes in production): `npm run bid:winner-expiry` or `POST /api/cron/bid-winner-expiry` with the same `Authorization: Bearer $CRON_SECRET` header. Member confirm win: `POST /api/auctions/{id}/confirm` (session).

### SMS (T7.1)

Outbound SMS uses the Twilio SDK when `TWILIO_*` env vars are set; otherwise sends are **mock-logged** to the server console (no A2P 10DLC registration required locally). Every send is recorded in `sms_message` (`provider_sid`, direction, status). Transactional SMS is uncapped; marketing SMS is capped at **10/day** (keyword alerts **5/day** sub-limit) with **digest** fallback. Marketing respects member quiet hours (default 9pm–8am member timezone) and defers until `POST /api/cron/sms-deferred` runs. Inbound `STOP` / `HELP` / `START`: `POST /api/sms/webhooks/twilio` (configure the Twilio number’s messaging webhook to this URL).

Trust badge recompute (daily in production): `npm run trust:recompute-badges` or `POST /api/cron/trust-badges` with the same `Authorization: Bearer $CRON_SECRET` header.

Triage anti-gaming signals (daily in production): `npm run triage:signals` or `POST /api/cron/triage-signals` with the same `Authorization: Bearer $CRON_SECRET` header. Computes bid collusion and queue-cancel flags for admin Triage (UC-S-16 / T8.7).

Queue expiry (daily in production): `npm run queue:expiry` or `POST /api/cron/queue-expiry` with the same `Authorization: Bearer $CRON_SECRET` header. Queue promotion runs inside the batch lifecycle job when batches open.

Pickup reminders (hourly in production; sends at **8am local** on pickup day): `npm run pickup:reminders` or `POST /api/cron/pickup-reminders` with the same `Authorization: Bearer $CRON_SECRET` header.

Phone OTP (signup / verification): `POST /api/auth/otp/send` and `POST /api/auth/otp/verify` — rate limited at **5 sends/hour/phone**, **20 sends/hour/IP** (configurable via `OTP_SEND_MAX_PER_HOUR_PER_IP`), and **10 verification attempts/code** (§5.16).

**Credential login and signup:** Password sign-in is throttled per IP (middleware on the credentials callback) and per email (in `authorize`). `POST /api/auth/signup` is throttled per IP. Optional overrides: `CREDENTIAL_LOGIN_MAX_PER_HOUR_PER_IP`, `CREDENTIAL_LOGIN_MAX_PER_HOUR_PER_IDENTIFIER`, `SIGNUP_MAX_PER_HOUR_PER_IP`, `OTP_SEND_MAX_PER_HOUR_PER_IP` (see `.env.example`). Limits are best-effort per runtime instance.

**Health probe:** `GET /api/health` checks Postgres connectivity. In production (`NODE_ENV` or `VERCEL_ENV`), the route is **fail-closed** unless you set `HEALTH_PROBE_SECRET` and send `Authorization: Bearer $HEALTH_PROBE_SECRET`. Local dev without a production runtime remains open when the secret is unset.

### Error monitoring (T10.5)

Production uses **[@sentry/nextjs](https://docs.sentry.io/platforms/javascript/guides/nextjs/)** for server, edge (middleware), and browser. Set the same DSN in `SENTRY_DSN` and `NEXT_PUBLIC_SENTRY_DSN` on Vercel. Without a DSN, the SDK does not send events (local dev stays quiet). Performance traces sample at **10%** in production; Session Replay is off. Cron route failures and SMS/Twilio send failures are reported with **no phone numbers or message bodies** in Sentry payloads (see `src/lib/observability/sentry-privacy.ts`).

Optional: set `SENTRY_ORG`, `SENTRY_PROJECT`, and `SENTRY_AUTH_TOKEN` in CI to upload source maps during `npm run build`.

**Twilio inbound webhook:** `POST /api/sms/webhooks/twilio` validates `X-Twilio-Signature` when `TWILIO_AUTH_TOKEN` is set. In production, requests are **rejected** if the token is missing (fail-closed).

Anti-gaming (T9.4): **feedback upvotes** capped at `SystemConfig.feedback_vote_daily_limit` (default **20/day**) via `POST /api/feedback/{id}/vote`; **buyer receipt** via `POST /api/orders/{ref}/confirm-receipt` when the order is `ready` (member order detail — sets `picked_up_source = buyer`); OTP limits above (UC-SC-106–108, UC-B-15).

## Verification gate

```bash
npm run build
npm run lint
npm run test
```

Without `DATABASE_URL`, Vitest skips PostgreSQL integration packs (`describe.skipIf(!DATABASE_URL)` in `prisma/*.integration.test.ts`). That is expected for the default local gate above.

### PostgreSQL integration tests (CI)

GitHub Actions job **`verify-postgres`** (`.github/workflows/ci.yml`) starts a **Postgres 16** service container, sets `DATABASE_URL` and `DATABASE_URL_UNPOOLED` to the same CI URL, runs `npx prisma migrate deploy`, then executes all `*.integration.test.ts` files (concurrency row-lock proofs UC-SC-96–101 and related). Pull requests run this job alongside **`verify`**; the **`verify`** job still runs the full suite without `DATABASE_URL` so skips remain valid there.

To run the same packs locally:

```bash
export DATABASE_URL='postgresql://USER:PASS@localhost:5432/community_market'
export DATABASE_URL_UNPOOLED="$DATABASE_URL"
npx prisma migrate deploy
npm run test -- prisma/concurrency.integration.test.ts prisma/stock-reservation-race.integration.test.ts
```

### Lighthouse CI (T10.1)

With Postgres migrated and seeded:

```bash
npm run seed:lighthouse   # writes lighthouse-urls.json
npm run build && npm run start
npm run lighthouse:ci
```

GitHub Actions runs the same audit on pull requests (see `.github/workflows/ci.yml`).

## Production launch (T10.5)

Operational docs only — **production is not configured by this repository**.

| Doc | Purpose |
|-----|---------|
| [`docs/production-launch-checklist.md`](docs/production-launch-checklist.md) | Maps each T10.5 criterion to code vs human ops and verification steps |
| [`docs/production-runbook.md`](docs/production-runbook.md) | Restore DB, rotate secrets, promote/demote admin, transfer founder, cron reference |

Public legal stubs (counsel must replace before launch): app routes `/terms` and `/privacy`.

**You configure externally when ready:** Vercel project, custom domain, Neon/Supabase Postgres, Cloudflare R2, Mux, Twilio A2P 10DLC, **Sentry project + DSN** (app SDK wired in this repo), backups, and `CRON_SECRET` in Vercel (cron schedules ship in `vercel.json`).

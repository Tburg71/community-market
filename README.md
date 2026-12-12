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

Orphan cleanup: `npm run media:orphan-cleanup` or `POST /api/cron/media-orphan-cleanup` with `Authorization: Bearer $CRON_SECRET` in production.

Batch lifecycle (batch open/close, bid close at `ends_ts`, order auto-confirm — every minute in production): `npm run batch:lifecycle` or `POST /api/cron/batch-lifecycle` with the same `Authorization: Bearer $CRON_SECRET` header. Producer **mark ready** is `POST /api/batches/{id}/mark-ready` (authenticated producer session).

Bid winner confirmation expiry (every 5 minutes in production): `npm run bid:winner-expiry` or `POST /api/cron/bid-winner-expiry` with the same `Authorization: Bearer $CRON_SECRET` header. Member confirm win: `POST /api/auctions/{id}/confirm` (session).

### SMS (T7.1)

Outbound SMS uses the Twilio SDK when `TWILIO_*` env vars are set; otherwise sends are **mock-logged** to the server console (no A2P 10DLC registration required locally). Every send is recorded in `sms_message` (`provider_sid`, direction, status). Transactional SMS is uncapped; marketing SMS is capped at **10/day** (keyword alerts **5/day** sub-limit) with **digest** fallback. Marketing respects member quiet hours (default 9pm–8am member timezone) and defers until `POST /api/cron/sms-deferred` runs. Inbound `STOP` / `HELP` / `START`: `POST /api/sms/webhooks/twilio` (configure the Twilio number’s messaging webhook to this URL).

Trust badge recompute (daily in production): `npm run trust:recompute-badges` or `POST /api/cron/trust-badges` with the same `Authorization: Bearer $CRON_SECRET` header.

Triage anti-gaming signals (daily in production): `npm run triage:signals` or `POST /api/cron/triage-signals` with the same `Authorization: Bearer $CRON_SECRET` header. Computes bid collusion and queue-cancel flags for admin Triage (UC-S-16 / T8.7).

Queue expiry (daily in production): `npm run queue:expiry` or `POST /api/cron/queue-expiry` with the same `Authorization: Bearer $CRON_SECRET` header. Queue promotion runs inside the batch lifecycle job when batches open.

Pickup reminders (hourly in production; sends at **8am local** on pickup day): `npm run pickup:reminders` or `POST /api/cron/pickup-reminders` with the same `Authorization: Bearer $CRON_SECRET` header.

Phone OTP (signup / verification): `POST /api/auth/otp/send` and `POST /api/auth/otp/verify` — rate limited at **5 sends/hour/phone** and **10 verification attempts/code** (§5.16).

Anti-gaming (T9.4): **feedback upvotes** capped at `SystemConfig.feedback_vote_daily_limit` (default **20/day**) via `POST /api/feedback/{id}/vote`; **buyer receipt** via `POST /api/orders/{ref}/confirm-receipt` when the order is `ready` (member order detail — sets `picked_up_source = buyer`); OTP limits above (UC-SC-106–108, UC-B-15).

## Verification gate

```bash
npm run build
npm run lint
npm run test
```

### Lighthouse CI (T10.1)

With Postgres migrated and seeded:

```bash
npm run seed:lighthouse   # writes lighthouse-urls.json
npm run build && npm run start
npm run lighthouse:ci
```

GitHub Actions runs the same audit on pull requests (see `.github/workflows/ci.yml`).

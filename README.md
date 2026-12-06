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

Batch lifecycle (open / close jobs, every minute in production): `npm run batch:lifecycle` or `POST /api/cron/batch-lifecycle` with the same `Authorization: Bearer $CRON_SECRET` header. Producer **mark ready** is `POST /api/batches/{id}/mark-ready` (authenticated producer session).

Trust badge recompute (daily in production): `npm run trust:recompute-badges` or `POST /api/cron/trust-badges` with the same `Authorization: Bearer $CRON_SECRET` header.

## Verification gate

```bash
npm run build
npm run lint
npm run test
```

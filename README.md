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

## Verification gate

```bash
npm run build
npm run lint
npm run test
```

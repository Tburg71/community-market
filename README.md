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
npx neon@latest login          # one-time browser auth
npx neon@latest env pull         # writes DATABASE_URL (+ DIRECT_URL) to .env.local
npx prisma migrate deploy
npm run db:seed
```

Use **pooled** `DATABASE_URL` for the Next.js app; **direct** `DIRECT_URL` for `prisma migrate deploy` (see `prisma/schema.prisma`).

## Verification gate

```bash
npm run build
npm run lint
npm run test
```

# Production operations runbook (T10.5)

Operational procedures for the Community Market stack on **Vercel + managed Postgres (Neon or Supabase) + Cloudflare R2 + Mux + Twilio**. This document is for founders and admins with infrastructure access. It does **not** replace your host vendor consoles.

**Scope:** restore database, rotate secrets, promote/demote admins, transfer founder role, and founder recovery expectations.

---

## Before an incident

1. **Document who has access:** Vercel project, Postgres provider, Cloudflare R2, Mux, Twilio, domain DNS.
2. **At least two admin-capable accounts** in production (one founder + one promoted admin). See [Founder recovery](#founder-recovery).
3. **`CRON_SECRET` set in production** — cron routes reject unauthenticated calls when `NODE_ENV=production` and the secret is unset incorrectly; production **must** set `CRON_SECRET` (see `.env.example`).
4. **Backups enabled** on Postgres (daily) and R2 versioning — see `docs/production-launch-checklist.md`.
5. **Sentry** — create a Sentry project and set `SENTRY_DSN` and `NEXT_PUBLIC_SENTRY_DSN` (same value) plus `SENTRY_ENVIRONMENT` on Vercel. Cron failures and SMS transport errors appear in Sentry; payloads scrub phones and message bodies. After deploy, trigger a test error from a non-production environment or watch the Sentry **Issues** stream during the launch smoke test.

---

## Restore Postgres database

Use your provider’s backup / point-in-time restore (PITR). Steps differ by vendor; pattern is the same.

### Neon

1. In the Neon console, open the **production branch**.
2. Use **Restore** or create a **new branch** from a historical timestamp (PITR) if you need to inspect before cutover.
3. If you restored to a **new branch**, update Vercel env vars:
   - `DATABASE_URL` (pooled connection string)
   - `DATABASE_URL_UNPOOLED` (direct, for migrations)
4. From a trusted machine with those env vars loaded:

   ```bash
   npx prisma migrate deploy
   ```

   Only needed if the restored snapshot predates applied migrations. On a normal PITR of the same branch, schema should already match.

5. Redeploy or restart Vercel so app instances pick up new URLs if they changed.
6. Smoke-test: sign in as founder, open admin Users, confirm data looks correct.

### Supabase

1. Use **Database → Backups** (plan-dependent) or support-guided PITR.
2. Update `DATABASE_URL` / `DATABASE_URL_UNPOOLED` in Vercel if the connection string changed.
3. Run `npx prisma migrate deploy` if required (same rule as Neon).
4. Smoke-test as above.

### After restore

- **Sessions:** `AUTH_SECRET` unchanged → existing sessions may still work; if you rotated `AUTH_SECRET` during the incident, all users must sign in again.
- **Twilio / Mux / R2:** unchanged by DB restore; verify media playback and a test SMS if those subsystems were involved in the incident.
- **Cron:** confirm Vercel Cron (or external scheduler) still sends `Authorization: Bearer $CRON_SECRET` to `/api/cron/*` routes listed in `README.md`.

---

## Rotate secrets

Rotate in the **vendor console** first, then update **Vercel → Settings → Environment Variables** for **Production** (and Preview/Staging if shared). Trigger a **redeploy** after changing secrets.

| Secret | Where to rotate | App impact |
|--------|-----------------|------------|
| `DATABASE_URL` / `DATABASE_URL_UNPOOLED` | Postgres provider | Brief outage during cutover; run `prisma migrate deploy` only if needed |
| `AUTH_SECRET` | Generate: `openssl rand -base64 32` | **All sessions invalidated**; users re-login |
| `CRON_SECRET` | Generate new random string | Update Vercel Cron job header **in the same change window** |
| `TWILIO_AUTH_TOKEN` | Twilio console | SMS fails until updated; webhook signature validation uses this token |
| `R2_ACCESS_KEY_ID` / `R2_SECRET_ACCESS_KEY` | Cloudflare R2 API tokens | New uploads/signing fail until updated |
| `MUX_TOKEN_ID` / `MUX_TOKEN_SECRET` | Mux dashboard | Video upload pipeline fails until updated |
| `MUX_WEBHOOK_SIGNING_SECRET` | Mux webhook settings | Webhook verification fails until updated |
| `SENTRY_DSN` / `NEXT_PUBLIC_SENTRY_DSN` | Sentry project settings | Error monitoring stops until updated; rotate rarely |
| `SENTRY_AUTH_TOKEN` | Sentry auth tokens | Source map upload fails on build until updated |
| Twilio / Mux / R2 | Prefer **dual-key** cutover: add new key, deploy env, remove old key |

**Never** commit secrets to git. Use Vercel (or your secrets manager) as source of truth in production.

### Order of operations (recommended)

1. Announce maintenance if user-visible impact expected.
2. Create new secret in provider.
3. Add new value in Vercel Production env (keep old until deploy succeeds).
4. Redeploy production.
5. Revoke old secret at provider.
6. Verify: sign-in, one cron route (`POST /api/cron/batch-lifecycle` with Bearer), one image URL, one OTP/SMS if applicable.

---

## Promote admin

**Who:** any user with the `admin` or `founder` role.

**UI (preferred):**

1. Sign in at `/admin/signin`.
2. **Users** → open the person → **Promote to admin**.
3. Enter a **reason** (required; logged to immutable `AdminAction`).

**API:**

```http
POST /api/admin/users/{personId}/promote
Content-Type: application/json

{ "reason": "On-call coverage for launch week" }
```

**Rules (enforced in code):**

- Target must be an active (non-removed) member.
- Target cannot already be `admin` or `founder`.
- Action is audited in `AdminAction` with `action = role_change`.

---

## Demote admin

**Who:** any `admin` or `founder` (founder cannot be demoted).

**UI:**

1. **Admin → Users** → open the admin → **Demote admin**.
2. Provide a **reason**.

**API:**

```http
POST /api/admin/users/{personId}/demote
Content-Type: application/json

{ "reason": "Role no longer needed" }
```

**Rules:**

- Cannot demote the **founder**.
- Cannot demote the **last admin-capable** account (founder counts as admin-capable).
- Target loses `admin` role only; member/producer roles remain.

---

## Transfer founder role

**Who:** only the current **founder**.

**UI (preferred):**

1. **Admin → Settings → Transfer founder role** (`/admin/settings/founder-transfer`).
2. Select another **admin** (must already have `admin` role).
3. Enter **reason** and complete **second confirmation**.
4. Outgoing and incoming founders receive email notifications when `EMAIL_FROM` is configured.

**API:**

```http
POST /api/admin/founder-transfer
Content-Type: application/json

{
  "targetPersonId": "<admin-person-uuid>",
  "reason": "Succession plan",
  "confirmed": true
}
```

**Rules:**

- Founder cannot transfer to self.
- Target must be an active **admin** (not removed).
- Outgoing founder keeps **admin** but loses **founder** and **SystemConfig** edit access.
- New founder gains **founder**; cannot be demoted while still founder.

**Planning:** transfer to a trusted admin before long absence; do not wait for an emergency.

---

## Founder recovery

T10.5 requires a **documented recovery path** and that a **second admin knows** it.

### Preventive (do before launch)

| Step | Owner | Notes |
|------|--------|------|
| Promote a backup admin | Founder | [Promote admin](#promote-admin) |
| Share this runbook with backup admin | Human ops | Store in your team wiki / password manager attachment |
| Secure founder credentials | Founder | Password manager; not shared in chat |
| Record `FOUNDER_EMAIL` / emergency phone | Founder + backup admin | Matches production seed or post-launch account |
| Legal / Terms | Human ops | Replace `/terms` and `/privacy` placeholders |

### If the founder account is locked out (password lost)

1. Use **Postgres provider** access (not the app) only if no other admin can reset access via product flows.
2. Preferred: backup **admin** signs in and continues operations; founder resets password via your chosen support process (email verification is off unless `ENABLE_EMAIL_VERIFICATION=true`).
3. Worst case: controlled password reset via direct DB update on `Person` (bcrypt hash) using `npm run` / one-off script on a secure machine — **document who is allowed to do this** in your cooperative policy. The repo seed uses `FOUNDER_*` env at first seed only; production passwords live only in the DB after bootstrap.

### If the founder is unavailable but admins remain

1. Backup admin operates triage, users, disputes per existing admin permissions.
2. **SystemConfig** edits require **founder** — schedule [founder transfer](#transfer-founder-role) when the founder returns, or use succession plan agreed in advance.

### If only one admin-capable account exists

Treat as **launch blocker**: promote a second admin before going live (`docs/production-launch-checklist.md`).

---

## Cron routes reference

All require `POST` and `Authorization: Bearer $CRON_SECRET` in production.

| Route | Suggested schedule | Purpose |
|-------|-------------------|---------|
| `/api/cron/batch-lifecycle` | Every 1 min | Batch open/close, bid close, order auto-confirm |
| `/api/cron/bid-winner-expiry` | Every 5 min | Bid winner confirmation window |
| `/api/cron/sms-deferred` | Every 15 min | Deferred marketing SMS |
| `/api/cron/pickup-reminders` | Hourly | 8am local pickup-day reminders |
| `/api/cron/media-orphan-cleanup` | Daily | Orphan media cleanup |
| `/api/cron/trust-badges` | Daily | Trust badge recompute |
| `/api/cron/triage-signals` | Daily | Admin triage signals |
| `/api/cron/queue-expiry` | Daily | Queue entry expiry |
| `/api/cron/keyword-alert-reset` | Daily | Keyword alert daily counters |
| `/api/cron/plan-expiry-sms` | Daily | Producer plan expiry SMS |

### `vercel.json` (checked in)

Production cadence is defined in the repo root `vercel.json`. After deploy, confirm jobs appear under **Vercel → Project → Settings → Cron Jobs** (or **Schedules**).

| Route | Cron expression (UTC) |
|-------|------------------------|
| `/api/cron/batch-lifecycle` | `* * * * *` (every minute) |
| `/api/cron/bid-winner-expiry` | `*/5 * * * *` |
| `/api/cron/sms-deferred` | `*/15 * * * *` |
| `/api/cron/pickup-reminders` | `0 * * * *` (hourly) |
| `/api/cron/keyword-alert-reset` | `0 0 * * *` |
| `/api/cron/media-orphan-cleanup` | `30 2 * * *` |
| `/api/cron/trust-badges` | `0 3 * * *` |
| `/api/cron/triage-signals` | `30 3 * * *` |
| `/api/cron/queue-expiry` | `0 4 * * *` |
| `/api/cron/plan-expiry-sms` | `0 14 * * *` |

**Auth:** set `CRON_SECRET` on the Vercel project. Vercel sends `Authorization: Bearer <CRON_SECRET>` on each invocation; handlers use `isCronAuthorized` and return **401** when the header does not match (required in production). Rotating the secret: update the env var, redeploy so the new deployment’s build picks up the value, then verify the next run in the Cron Jobs log.

**External scheduler:** `POST https://<production-domain><route>` with `Authorization: Bearer $CRON_SECRET` and the same cadence as above.

---

## Related docs

- Launch checklist (owners + status): `docs/production-launch-checklist.md`
- Local/staging setup: `README.md`
- Product spec: `docs/design.md`
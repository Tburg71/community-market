# AGENTS.md — Community Food Cooperative

This file tells you (the AI agent) how to work in this repository. Read it fully before doing anything. Then read `docs/design.md` for the full specification, `docs/use-cases.md` for the traceability inventory, and `docs/ui.md` for the UI specification. Then work from `docs/tasks.md`.

## Project

A mobile-first web marketplace for a local food community. Producers list products in batches (food and livestock); buyers commit orders, confirm via SMS, and pick up or receive delivery. Payment is offline. A small admin team moderates. The app has separate member, producer, and admin surfaces.

## Stack

- **Frontend + backend:** Next.js (App Router, TypeScript), Tailwind CSS
- **Database:** PostgreSQL (via Prisma ORM)
- **Auth:** NextAuth (email + password; separate admin auth guard)
- **SMS:** Twilio (A2P 10DLC required for US)
- **Object storage:** Cloudflare R2 (product images, QR codes)
- **Image processing:** Sharp (server-side) + browser Canvas API (client-side resize before upload)
- **Video:** Mux (Direct Upload via `@mux/upchunk`; HLS delivery; poster frame)
- **Hosting:** Vercel + managed Postgres (Neon or Supabase)
- **No Redis. No queue service. No Stripe. No AI features.**

## Conventions

- **Language:** TypeScript with `strict: true`. No `any` without a comment explaining why.
- **Naming:** camelCase for variables/functions, PascalCase for types/components, kebab-case for files.
- **API routes:** REST under `/api/*` using Next.js route handlers. Return typed JSON.
- **Database access:** through the ORM. No raw SQL except where documented (e.g., capacity reservation locking) and tested.
- **Mobile-first:** all member and producer UI designed for 360–430px width first. Bottom navigation. Touch targets ≥ 44×44px.
- **Server-side validation:** every input validated on the server, even if the client also validates.
- **UI:** follow `docs/ui.md` for tokens, components, and screen layouts. Use Lucide icons. Match the spacing scale and typography exactly.

## Verification gate (mandatory)

**Before declaring any task complete, run all three and paste the output:**

```
npm run build
npm run lint
npm run test
```

If any fails, fix it and re-run. **Do not proceed to the next task until all three pass.** Do not report "done" without pasting the command output.

## Non-obvious constraints (read carefully)

These are the areas where past attempts have produced bugs. Pay attention.

### 1. Timezones

**Never use UTC for batch calculations.** Batch `open_ts`, `close_ts`, `ready_ts`, and pickup windows are computed in the producer's configured timezone (`PickupLocation` hours are in producer timezone; batch times are absolute timestamps but are computed relative to pickup dates in that timezone). Write tests for timezone edge cases.

### 2. Batch state machine

Batches have a strict lifecycle. Do not allow invalid transitions.

```
scheduled → open → closed → ready → picked_up
                ↘ cancelled (from any state)
```

- `scheduled → open` at `open_ts` (by background job).
- `open → closed` at `close_ts` (by background job).
- `closed → ready` when the producer marks the batch ready (manual action).
- `ready → picked_up` when the producer marks picked up (or via auto-confirm after `order_auto_confirm_days`).
- Any state → `cancelled` (manual action; cascades to orders, queue entries, and bids).

Invalid transitions must be rejected at the API layer.

### 3. Order model

**One order per (member, producer, batch).** If a member orders from three batches of the same producer, that's three orders. This is a fundamental change from earlier versions — do not collapse into one order per producer.

**Order status transitions:**
```
ordered → ready → picked_up
       ↘ cancelled
```
`picked_up` is terminal. `cancelled` is terminal. Track `picked_up_source` (`producer | buyer | auto`).

There is no `delivered` order status: **`picked_up` means handoff complete** for both pickup and delivery. Every completed order (all `sale_channel` values) must pass `ready` then `picked_up`. See `docs/design.md` §5.7.

### 4. Batch modes

`Batch.mode` is `batch` or `made_to_order`:
- **`batch`**: `production_quantity` is the cap; `available_quantity` decrements as orders come in; sold out at 0.
- **`made_to_order`**: MTO **offerings** keep `production_quantity` / `available_quantity` null; schedulable capacity is dynamic (per-day caps × eligible pickup days in the listing window). Orders accepted until `close_ts`. Auction not allowed on this batch. Queue allowed only if capped.

**Mode is immutable after the batch opens.** Producer must cancel and recreate to change mode.

### 5. Capacity reservation concurrency

Stock reservation (order creation, queue promotion, auction open) must use database row locks (`SELECT ... FOR UPDATE` or equivalent) in a single transaction. Write a test that simulates two simultaneous commits for the last available slot — one must succeed, one must fail cleanly with a specific error.

### 6. Bid (internal name `Auction`)

**User-facing term is "Bid."** The schema entity is `Auction` (internal). Do not rename the schema. All copy, SMS, and labels use "Bid."

**Auction rules:**
- Bids are whole-lot only. One winner, one order.
- Auction `ends_ts + confirm_window` must be ≤ `batch.close_ts`.
- Auction only on `batch` mode.
- Auction open reserves `quantity` from `available_quantity`.
- Auction cancellation releases stock immediately.
- Minimum bid increment is $1.00 (from `SystemConfig.auction_bid_minimum_cents`).
- Race condition: reject bids below `current_high + increment` with specific error.

### 7. Pickup windows

Hybrid model:
- `PickupLocation` has recurring `pickup_hours` (JSON array of day/time windows).
- Each batch references a `PickupLocation` and snapshots its effective pickup window at creation (`effective_pickup_window`).
- Per-batch override available (`"arrange_directly"` or specific `{start_ts, end_ts}`).
- Changing location hours does not affect existing batches.

### 8. Delivery

- **No address storage anywhere.** Only the buyer's `Person.postal_code` (ZIP) and the producer's ZIP config are stored.
- Delivery eligibility: buyer has ZIP set AND ZIP is in the product's effective ZIP list AND all order items are delivery-eligible.
- Delivery fee is producer-level default with per-product override. Order fee = max of effective fees across items.
- Full address is exchanged offline between buyer and producer.
- Producer sees the buyer's ZIP on delivery orders — not a street address.

### 9. Zips and locations

- US 5-digit ZIPs only.
- State codes are 2-letter uppercase.
- Pickup locations are structured addresses.

### 10. Media uploads

- **Direct-to-storage uploads.** Do not proxy bytes through the API. Use signed URLs (R2 for images, Mux for videos).
- Client-side image resize (max 2400px longest side, WebP q80, strip EXIF) is required.
- **No file size cap on videos** (Mux charges per minute, not per byte). Duration cap per tier (60s free / 180s paid).
- EXIF stripped on both client and server (defense in depth).
- Reject on processing failure. 3 consecutive failures → support nudge.
- Orphan cleanup after 24h.

### 11. Keyword alerts and product subscriptions

Two distinct notification mechanisms:
- **`KeywordAlert`** — member sets a keyword; matches fire when a **batch opens** OR a **skills-wanted entry is created** (not on product publish — browse may show listings before any open batch). Grouping-agnostic; SMS includes grouping label ("New in Livestock: ...").
- **`ProductSubscription`** — member taps "Notify me" on a specific product; fires on every new batch of that product.

Marketing SMS (both mechanisms + bid-related non-transactional messages) counts toward the **10/day per-member cap**, with keyword alerts keeping their 5/day sub-limit. Digest beyond.

### 12. Transactional vs marketing SMS

- **Transactional (no cap, always sent):** order status, bid win, queue promotion, pickup reminders, batch-ready, plan expiry, batch cancellation.
- **Marketing (10/day cap, digest beyond):** keyword alerts (5/day sub-limit), product subscriptions, batch openings.

### 13. Transaction trust (v1.16)

**No public star reviews.** After `picked_up`, bilateral **OrderTrustRating** with double-blind reveal; feedback text is private. Only **`trust_badge_tier`** is public (`docs/design.md` §5.19). Do not build a Yelp-style review wall. Admin **Triage** has no flagged-review queue; trust abuse uses disputes plus **void ratings** on orders (`docs/design.md` §9.14, UC-A-20).

### 14. Batch cancellation cascade

Cancelling a batch:
- Cancels orders in `ordered` and `ready` (not `picked_up`).
- Cancels queue entries targeting the batch.
- Cancels open bids on the batch; notifies bidders.
- Releases reserved stock.
- Notifies affected members and the producer.

### 15. Founder role

- First account seeded with `admin` + `founder`.
- Founder cannot be demoted by any admin.
- Founder cannot remove their own account (must transfer founder role first).
- Only the founder edits `SystemConfig`.
- Founder role transfer requires reason and confirmation.

### 16. Batch creation validation

- `close_ts > open_ts > now` at creation.
- `ready_ts < pickup_window_start` (if pickup window exists).
- `auction.ends_ts + confirm_window <= close_ts`.
- Multi-batch creation validates each batch; invalid ones are skipped with warning.
- `ProductCapacity` table is dropped; batch creation replaces capacity configuration.

### 17. Settled amount

`Order.settled_amount_cents` (nullable) is set by the producer at pickup (default "As confirmed" → null). Used for producer revenue reporting. **Not visible to the member.** Admin can see it.

### 18. Grouping

`Product.grouping` is `food | livestock`. Required. Livestock can offer delivery (pickup is default). No "Other" grouping in v1.15 (deferred).

## Forbidden actions

- **Do not modify the database schema without asking.** Propose the change, describe the migration, wait for approval.
- **Do not add dependencies** without asking. If you believe one is needed, propose it with a reason.
- **Do not modify `docs/design.md`, `docs/use-cases.md`, or `docs/ui.md`** without approval. These are the source of truth. If you find a discrepancy, note it and ask.
- **Do not commit directly to `main`.** Work in a branch.
- **Do not silently catch and ignore errors.** Log them; surface them.
- **Do not implement features not in `docs/tasks.md`.** If you think something is missing, note it and ask.

## Documentation when the application changes

When you change code or configuration, keep documentation accurate using this split:

### Source-of-truth specs (approval required)

These define **what the product does**. Do **not** edit them to match a shortcut in code unless the human approves the spec change first:

- `docs/design.md` — system behavior
- `docs/ui.md` — tokens, components, screens
- `docs/use-cases.md` — use case inventory and acceptance
- `docs/tasks.md` — task list, acceptance criteria, and build order (when scope or ordering changes)

If implementation reveals a discrepancy, **stop and ask**: describe the gap, propose a spec or task update, and wait for approval. After approval, update the spec in the **same PR** as the code that implements it.

### Operational docs (update in the same PR as the change)

These describe **how to work in the repo**. Update them whenever the change would mislead the next reader:

| File | Update when… |
|------|----------------|
| `README.md` | Setup, scripts, migrations, seed, or local dev workflow changes |
| `.env.example` | New or renamed required environment variables |
| `AGENTS.md` | Stack, conventions, verification gate, or agent workflow rules change |

### PR and task hygiene

- In the PR description, list **which docs changed** and why (or explicitly state “no spec changes; code matches §…”). 
- Per-task acceptance in `docs/tasks.md` may require doc updates (for example stack notes in `AGENTS.md`); satisfy those in the task PR.
- Do **not** expand scope by rewriting approved specs without approval, even if the rewrite would be “more accurate.”

## Working pattern

1. Read the task in `docs/tasks.md`. Each task references a use case ID.
2. Read the relevant sections of `docs/design.md`, `docs/ui.md`, and the full use case in `docs/use-cases.md`.
3. If anything is ambiguous, **ask before coding**.
4. Implement the task in a small, reviewable branch.
5. Run the verification gate. Paste the output.
6. Stop and wait for review. Do not proceed to the next task on your own.

## What "done" means

A task is done when:

- All acceptance criteria in `docs/tasks.md` are met.
- The verification gate passes.
- The use case it traces to is fully satisfied.
- The diff is small enough to review in one sitting.
- Any new behavior has at least one test.

## Helpful references

- Design document: `docs/design.md` (v1.16)
- UI specification: `docs/ui.md` (v1.16)
- Use case inventory: `docs/use-cases.md` (v1.16)
- Task list: `docs/tasks.md`
- Twilio SDK: use the official SDK; do not hand-roll HTTP calls
- Next.js App Router docs: https://nextjs.org/docs/app
- Lucide icons: https://lucide.dev/icons
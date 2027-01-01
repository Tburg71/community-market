# Task List — Community Food Cooperative v1.17

**Version:** 1.3
**Source spec:** Design Brief v1.17, UI Spec v1.17, Use Cases v1.17
**Status:** In progress — v1.17 scope (food fulfillment + vendor cart) approved 2026-12-29; implementation follows Phase 11 below after Phase 10 launch gate items as coordinated.

Work tasks **in order** for net-new scope. Do not start a task until the previous one is reviewed and approved unless your coordinator assigns a doc-only sync. Each task references a use case ID from `docs/use-cases.md` and spec sections from `docs/design.md` and `docs/ui.md`.

### Tracking snapshot (`main`, 2026-12-13)

| Phase | Tasks | Shipped on `main` |
|-------|-------|-------------------|
| 1–9 | T1.1–T9.4 | Acceptance criteria checked below (routes, UI, cron, tests) |
| 10 | T10.1–T10.5 | **T10.2**, **T10.4** complete; **T10.1** Lighthouse in CI (performance `warn` thresholds) — manual a11y sign-off open; **T10.3** repo controls shipped — OWASP ZAP / full IDOR HTTP matrix still open; **T10.5** ops/launch gate — see `docs/production-launch-checklist.md` |

**Ambiguous / not fully verified (left unchecked):** T10.1 WCAG spot-checks (touch targets, focus, contrast, SR labels, modals, CLS); T10.3 full UC-SC-79–95 route matrix + ZAP audit; T10.5 production infra, legal sign-off, prod smoke (stubs at `/terms` and `/privacy` only).

**Admin nav placeholders (out of task list):** `/admin/skills`, `/admin/moderation` are stubs; **A5** `/admin/products` (list + detail) shipped; triage-linked consoles for orders/batches/media/disputes are implemented.

**Build estimate:** 9–12 weeks part-time with AI assistance.

**Format for each task:**
- **ID and use case reference**
- **Goal** (one sentence)
- **Acceptance criteria** (checkbox list — all must be true to complete)
- **Spec sections** to read
- **Verification** (what to run / what to test)

**Before every task:** Read `AGENTS.md`. Confirm you understand the verification gate (`npm run build`, `npm run lint`, `npm run test`). After implementation, paste the output of all three commands.

---

## Phase 1: Foundation

### T1.1 — Project scaffold and auth foundation

**Use case:** UC-B-01, UC-B-02, UC-A-01
**Goal:** A Next.js app deploys with email/password auth, role support (member, producer, admin, founder), and a mobile-first empty shell.

**Acceptance criteria:**
- [x] Next.js app (App Router, TypeScript, Tailwind CSS) scaffolded; deploys to Vercel preview.
- [x] Managed Postgres connected; a health check endpoint confirms DB connectivity.
- [x] Prisma configured with the initial schema: `Person`, `Role`, `SystemConfig`.
- [x] Signup page: email, password, display name, phone, optional ZIP; email verification flow (can be a no-op behind a feature flag in dev).
- [x] Login page; session persisted via secure cookie (NextAuth).
- [x] `/admin` route protected by a separate guard that requires `role = admin`.
- [x] `SystemConfig` row seeded at setup with default values from §17.
- [x] Seed script creates the first admin with both `admin` and `founder` roles.
- [x] Mobile-first layout: bottom nav placeholder, 360–430px primary design.
- [x] `npm run build`, `npm run lint`, `npm run test` all pass with at least one smoke test.
- [x] `AGENTS.md` reviewed; Prisma is the ORM (not Drizzle); the file is updated to reflect this.

**Spec sections:** §2, §9, §10, §13, §17, `docs/ui.md` §2
**Verification:** Deploy preview URL; create a member account; log in; confirm `/admin` returns 403 for non-admin; confirm founder exists in the DB.

---

### T1.2 — Full Prisma schema and migrations

**Use case:** All use cases (foundation for everything)
**Goal:** The complete **v1.16** Prisma schema is defined, migrations run cleanly, and the schema matches `docs/design.md` §5.1.

**Acceptance criteria:**
- [x] All entities from §5.1 are defined in `schema.prisma`: Person, Role, ProducerProfile, OrderTrustRating, PickupLocation, ProducerPlan, ProducerDeliveryConfig, Product, ProductMedia, ProductChannel, Batch, Auction, Bid, Order, OrderItem, OrderSkillWanted, QueueEntry, SkillWanted, KeywordAlert, ProductSubscription, PaymentQR, MediaUpload, Feedback, FeedbackVote, SystemConfig, AdminAction.
- [x] All enums defined: role_kind, trust_badge_tier, pickup_location_status, product_status, product_grouping, product_media_kind, product_channel_kind, batch_mode, batch_status, auction_status, bid_status, order_status, payment_pref, sale_channel, fulfillment_kind, queue_entry_status, skill_wanted_status, keyword_alert_status, product_subscription_status, payment_qr_platform, payment_qr_status, media_upload_kind, media_upload_status, feedback_status, admin_action_kind, target_entity_type (incl. `order_trust_rating`).
- [x] All timestamp conventions applied per §5.20 erratum (created_ts + updated_ts on mutable entities; append-only have creation only; semantically named timestamps where applicable).
- [x] All unique constraints, foreign keys, and indexes from §5.1 present.
- [x] `prisma migrate dev` runs cleanly; migration files committed.
- [x] Seed script creates `SystemConfig` with all defaults from §17 (incl. trust window **14**, badge thresholds per §5.19).
- [x] No `ProductCapacity` table exists (dropped per §5.20).
- [x] `SystemConfig` includes `trust_rating_window_days` and trust badge threshold fields (§17).
- [x] Tests verify that all tables exist and all enum values are correct.

**Spec sections:** §5.1, §5.18, §5.19, §5.20, §17
**Verification:** `prisma migrate dev` succeeds; `prisma studio` shows all tables; count tables equals the expected count from §5.1.

---

## Phase 2: Producer setup and product model

### T2.1 — Pickup locations with recurring hours

**Use case:** UC-P-11, UC-SC-07, UC-SC-54, UC-SC-55, UC-SC-56, UC-SC-62
**Goal:** Producers can create, edit, and soft-delete pickup locations with structured US addresses and recurring weekly hours.

**Acceptance criteria:**
- [x] `PickupLocation` CRUD API: `POST /api/pickup-locations`, `GET`, `PATCH /{id}`, `DELETE /{id}`.
- [x] Address validation: street, city, 2-letter US state, 5-digit ZIP all required.
- [x] `pickup_hours` stored as JSON array of `{day_of_week, start_time, end_time}` in producer timezone.
- [x] Producer settings UI (P16, P17 in `docs/ui.md`): list, add, edit, delete with form validation.
- [x] Soft-delete blocked if any active batch references the location; returns 409 with affected batch list.
- [x] Ownership enforced: producer can only edit their own locations.
- [x] All constraint use cases above pass.

**Spec sections:** §5.10, §6.6, `docs/ui.md` P16, P17
**Verification:** Create a location with Saturday 9am–12pm hours; attempt delete with active batch (blocked); attempt invalid ZIP (rejected).

---

### T2.2 — Producer getting-started wizard

**Use case:** UC-P-01
**Goal:** New producers see a 3-step wizard (pickup location → first product → first batch) on first login. Skippable; reappears if incomplete.

**Acceptance criteria:**
- [x] Producer role granted → wizard state stored (e.g., `Person.wizard_completed` boolean or a `ProducerOnboarding` table).
- [x] Wizard appears on first login as producer (after approval); routes to `/producer/start`.
- [x] Step 1: create pickup location (reuses T2.1).
- [x] Step 2: create first product with Layer 1 fields only.
- [x] Step 3: create first batch (reuses T3.1 when available; placeholder in T2.2 that creates a basic batch).
- [x] Skip at any step exits wizard; state persists; reappears on next login until complete.
- [x] Completing all three steps marks wizard complete; never reappears.
- [x] Progress indicator shows "Step N of 3."

**Spec sections:** §6.2, `docs/ui.md` P1
**Verification:** New producer logs in → wizard appears; skip → wizard reappears next login; complete → wizard doesn't reappear.

---

### T2.3 — Product model and media pipeline

**Use case:** UC-P-02, UC-P-04, UC-B-04, UC-SC-50, UC-SC-51, UC-SC-52, UC-SC-53, UC-SC-64, UC-SC-65, UC-SC-66, UC-SC-67
**Goal:** Producers can create products (Layer 1 + Layer 2) with media, grouping, and channel configuration. R2 and Mux pipelines are functional.

**Acceptance criteria:**
- [x] `Product` CRUD API: `POST /api/products`, `GET`, `PATCH /{id}`, `DELETE /{id}` (delete blocked if active batches).
- [x] `ProductMedia` upload: images via R2 (client resize → signed URL → Sharp → variants); video via Mux Direct Upload (`@mux/upchunk`).
- [x] **Client-side resize:** browser resizes to max 2400px, WebP q80, strips EXIF before upload.
- [x] **Server-side Sharp:** generates thumb/card/hero variants + AVIF fallback.
- [x] **Video duration cap:** 60s free / 180s paid, enforced after Mux ingest; over-cap → `failed`.
- [x] Media caps per tier enforced (6/1 free, 12/3 paid).
- [x] `ProductChannel` config: buy_now (price), auction (enabled), trade (enabled).
- [x] At least one channel required (buy_now price OR trade accepted OR auction enabled).
- [x] Grouping (`food | livestock`) required.
- [x] Size validation: value > 0, unit in enum, `other` requires note.
- [x] Producer UI: product creation form (Layer 1 + expandable Layer 2), product edit, product detail (P4, P5, P6, P7 in `docs/ui.md`).
- [x] Orphan cleanup job: delete MediaUpload rows not attached within 24h.
- [x] All constraint use cases above pass.

**Spec sections:** §5.2, §5.8, §6.3, §6.4, `docs/ui.md` P4, P5, P6, P7
**Verification:** Upload 6 images + 1 video (accepted); 7th image (rejected); 60s video (accepted); 90s video on free tier (rejected); video on paid tier at 150s (accepted).

---

### T2.3a — Duplicate product

**Use case:** UC-P-27
**Goal:** Producers can duplicate an owned product into a new draft listing with copied scalar fields and channels but **fresh** media.

**Acceptance criteria:**
- [ ] `POST /api/products/{id}/duplicate` — producer auth; returns `{ productId }` (and product payload); 404 when product is not owned.
- [ ] New product is always `draft`; name suffixed `" (copy)"` within 120-character limit; grouping, description, size, channels, delivery overrides, and default batch quantity copy from source.
- [ ] No `ProductMedia` rows, no `mediaUploadIds`, and no R2/Mux upload id reuse; source gallery unchanged.
- [ ] No keyword alerts on duplicate; publish on the copy follows existing draft→active rules (alerts still only on batch open).
- [ ] P7 **Duplicate product** action navigates to P6 edit for the new id with `?duplicated=1` toast.
- [ ] P6 after duplicate shows empty media until new uploads.
- [ ] Service/API tests: copied scalars, empty media, source unchanged, draft status; IDOR matrix covers duplicate route.
- [ ] `npm run build`, `npm run lint`, `npm run test` pass.

**Spec sections:** §6.4 (duplicate bullet), `docs/ui.md` P6, P7, UC-P-27
**Verification:** Duplicate an active product with photos → new draft on P6 with no media; source product still has photos; duplicate a draft with no channels → draft copy allowed; another producer’s id → 404.

---

### T2.3b — Producer capacity limits (Phase 1)

**Use case:** UC-P-28, UC-P-29, UC-P-23, UC-S-15, UC-SC-132, UC-SC-133
**Goal:** Enforce §5.12.1 active-product and per-product batch caps with elevated limits, paused-at-cap create, and LIFO remediation on lapse.

**Acceptance criteria:**
- [x] `hasElevatedProducerLimits` selects free vs elevated `SystemConfig` caps (active products, batches per product, media).
- [x] API rejects publish/unpause at active cap (`producer_active_product_cap`); draft and explicit paused create allowed at cap.
- [x] API rejects batch create at per-product non-terminal cap (`producer_batch_cap`); multi-create skips or 422 per §5.12.1.
- [x] Daily plan job runs LIFO auto-pause when elevated limits lapse (UC-S-15).
- [x] My plan (P19) shows active product listing usage, limits, and per-product media copy.
- [x] Founder SystemConfig audit reason logs `field: old → new` with separate `Reason: …` (A20).
- [x] Tests cover cap enforcement and audit reason format.
- [x] All constraint use cases above pass.

**Spec sections:** §5.12.1, §6.3, §6.4, §6.5, §9.10, §14, `docs/ui.md` P19, A20
**Verification:** Free producer at 10/10 active → publish blocked, paused create OK; 5/5 batches on a product → sixth create 422; lapse paid-through with 15 actives → LIFO pauses 5 newest; founder edits one config field → admin log shows old → new and admin reason.

---

### T2.4 — Delivery defaults (producer-level)

**Use case:** UC-P-12
**Goal:** Producers can configure default delivery availability, ZIPs, and fee. Products inherit unless overridden.

**Acceptance criteria:**
- [x] `ProducerDeliveryConfig` CRUD: `GET /api/producer/delivery-config`, `PATCH`.
- [x] Default availability (boolean).
- [x] Default ZIP list (tag input, 5-digit US ZIPs).
- [x] Default fee (nullable; null = free).
- [x] Producer settings UI (P18 in `docs/ui.md`).
- [x] Changes apply immediately to products without overrides.

**Spec sections:** §5.11, §6.7, `docs/ui.md` P18
**Verification:** Set default ZIPs + fee; create a new product (inherits); override one product; change default (unoverridden product updates, overridden product doesn't).

---

### T2.5 — Member browse and product detail

**Use case:** UC-B-03, UC-B-04, UC-B-22, UC-B-28, UC-B-34, UC-SC-33
**Goal:** Members can browse products with grouping filter and sort, view product details with batch list, and set their ZIP for delivery eligibility.

**Acceptance criteria:**
- [x] Browse page with grouping filter `[All] [Food] [Livestock]` (default Food on first visit; last selection remembered).
- [x] Sort dropdown: Soonest pickup (default), Newest, Price low-high, Price high-low, Most ordered. Remembered per member.
- [x] Search scoped to selected grouping; debounced.
- [x] Product card: image, name, size, price, availability label, delivery label, producer **trust badge** (logo thumbnail when set — T2.6).
- [x] Product detail page (M4, M5 in `docs/ui.md`): image carousel, video, description, city + ZIP (not full address), delivery availability based on member ZIP, batch list (up to 5 with "Show all N dates" toggle), "Notify me" for no-batch products, "About producer" with top 3 skills.
- [x] ZIP field in member settings (M18); changing ZIP updates delivery eligibility immediately.
- [x] Search works client-side (simple text match; server-side search deferred to v1.16).
- [x] All constraint use cases above pass.

**Spec sections:** §5.11, §7.1, §7.2, §7.17, `docs/ui.md` M3, M4, M5, M18
**Verification:** Browse Food vs. Livestock; search "milk" in All vs. Food; set ZIP and see delivery labels change; expand batch list when >5 batches.

---

### T2.6 — Producer public profile (branding)

**Use case:** UC-P-24, UC-B-37
**Goal:** Producers have a public profile at `/producers/{slug}` with tagline, optional logo and profile video; logged-out visitors can view.

**Acceptance criteria:**
- [x] `ProducerProfile` CRUD for owning producer; public `GET` by slug (no auth).
- [x] Slug: unique, URL-safe; validated on save; optional redirect from previous slug.
- [x] Tagline ≤200 chars.
- [x] At most one logo (`producer_logo`) and one profile video (`producer_profile_video`) via R2/Mux; video duration caps match plan tier (same rules as T2.3).
- [x] Producer settings UI (`docs/ui.md` P24) and public page (M24).
- [x] Product detail and browse link producer name → profile; show logo/initials + trust badge on browse.
- [x] No admin pre-approval; admin media removal still works.

**Spec sections:** §5.18, §6.13, `docs/ui.md` M24, P24
**Verification:** Logged-out user opens `/producers/{slug}`; upload logo + 90s video on free tier (video rejected); paid tier accepts; slug collision rejected.

---

## Phase 3: Batch refactor

### T3.1 — Batch entity, creation, and stock reservation

**Use case:** UC-P-05, UC-P-07, UC-SC-04, UC-SC-05, UC-SC-19, UC-SC-43, UC-SC-44, UC-SC-45, UC-SC-57, UC-SC-76, UC-SC-96, UC-SC-116, UC-SC-117
**Goal:** Batches are first-class. Producers can create single batches with mode, quantity, close-time patterns, and pickup windows. Stock reservation uses row-locking.

**Acceptance criteria:**
- [x] `Batch` CRUD API: `POST /api/batches`, `GET`, `PATCH /{id}`, `DELETE /{id}` (delete per §5.3: zero orders, status `scheduled`/`open`/`cancelled`).
- [x] `Batch.archived_at` nullable; archive is separate `POST /api/batches/{id}/archive` (see T3.4 / §5.3).
- [x] Mode selection (batch / made_to_order). Mode immutable after open (422 if attempted).
- [x] `production_quantity` required for `batch` mode; optional for `made_to_order`.
- [x] `available_quantity` initialized correctly (production_quantity for batch; null or production_quantity for made_to_order).
- [x] Close-time patterns: 24h before pickup (default), 12h before pickup, explicit.
- [x] Pickup window snapshotted from location hours at creation; per-batch override supported ("arrange_directly" or specific window).
- [x] Validation: `close_ts > open_ts > now`; `ready_ts < pickup_window_start`; `pickup_window_start > now`.
- [x] `creation_event_id` set per batch.
- [x] Stock reservation (row-locking) for order creation, queue promotion, and auction open.
- [x] Concurrency test: two simultaneous orders for last slot — one succeeds, one fails cleanly.
- [x] Producer UI: batch creation single (P9 in `docs/ui.md`).
- [x] All constraint use cases above pass.

**Spec sections:** §5.3, §6.5, `docs/ui.md` P9
**Verification:** Create a `batch` mode batch with quantity 3; two concurrent orders for 3 each — one succeeds (3 reserved), one rejected (sold out); attempt mode change after open (blocked).

---

### T3.2 — Multi-batch creation

**Use case:** UC-P-06, UC-P-10, UC-SC-44
**Goal:** Producers can create a week's (or two weeks') worth of batches in one flow. Live preview validates each batch. Invalid batches are skipped with warnings.

**Acceptance criteria:**
- [x] Multi-batch creation API: `POST /api/batches/multi` with date range, frequency (daily / weekdays / specific days), shared settings.
- [x] All batches created share one `creation_event_id`.
- [x] Per-batch validation (derived close in past, pickup in past); invalid batches skipped with warnings.
- [x] Live preview in producer UI (P10 in `docs/ui.md`) updates as fields change; shows each batch validated.
- [x] CTA shows valid count ("Create 6 batches").
- [x] On success, navigate to batch group management (P12).
- [x] Producer UI: batch group management (P12 in `docs/ui.md`) — list of batches in group; group actions **Cancel all**, **Delete all**, and **Archive all** (delete/archive all-or-nothing when every batch qualifies; same retention rules as P11 / UC-P-26).
- [x] All constraint use cases above pass.

**Spec sections:** §6.5, `docs/ui.md` P10, P12
**Verification:** Create 7 daily batches for a week starting tomorrow; verify 7 batches created with shared creation_event_id; verify preview correctly skips invalid batches when start date is today.

---

### T3.x-SGC-1 — Spec merge (founder approval, CMC-169)

**Use case:** UC-P-06b, UC-SC-138–141 (planned)
**Goal:** Merge shared batch-group capacity (roving pickup) spec into `docs/design.md`, `docs/use-cases.md`, `docs/ui.md`.

**Acceptance criteria:**
- [x] Founder approved `shared-group-caps-spec-delta` (CMC-169, 2026-12-21).
- [x] Design §5.3 documents capacity pool, batch vs legacy groups, MTO group day caps, one group `close_ts`, confirmation warning.
- [x] UC-P-06b + constraint cases for shared pool and shared day cap stubbed in use cases.
- [x] UI notes for roving create, P12 group-header shared quantity, M7 same-day location warning.

**Depends on:** CMC-169 approval
**Blocks:** T3.x-SGC-2
**Spec sections:** §5.3, §6.5, `docs/ui.md` P9, P10, P12, M5, M7

---

### T3.x-SGC-2 — Schema: `batch_capacity_pool` + `mto_capacity_group_day_cap`

**Goal:** Human-approved Prisma migration; no app logic until reviewed.

**Acceptance criteria:**
- [ ] Migration SQL reviewed; down migration noted.
- [ ] `npm run build` passes.

**Depends on:** T3.x-SGC-1
**Blocks:** T3.x-SGC-3

---

### T3.x-SGC-3 — Roving group create API + producer UI

**Use case:** UC-P-06b
**Goal:** Create pool + rows via roving multi-batch / multi-offering API (`capacitySharing: true`, `locationIds[]`).

**Acceptance criteria:**
- [ ] Batch mode: one `production_quantity`, multiple locations × dates, pool row created, shared `close_ts`.
- [ ] MTO mode: multiple offerings, shared pool MTO fields, canonical listing close on pool.
- [ ] Legacy multi-batch unchanged when sharing not requested.
- [ ] P10 (or successor) UI multi-location + shared cap preview; P9 MTO roving path.
- [ ] Validation: reject mixed modes, mismatched MTO settings in one group.

**Depends on:** T3.x-SGC-2
**Blocks:** T3.x-SGC-4

---

### T3.x-SGC-4 — Group stock reservation (batch mode)

**Use case:** UC-SC-138–139
**Goal:** `reserveBatchStock` uses pool when present; auction + queue + order paths.

**Acceptance criteria:**
- [ ] Pool `FOR UPDATE` in same transaction as today.
- [ ] Concurrency test: two rows, last unit — one winner.
- [ ] Cancel/auction release restores pool.
- [ ] Member/producer UI shows group remaining.

**Depends on:** T3.x-SGC-3
**Blocks:** T3.x-SGC-5

---

### T3.x-SGC-5 — MTO group day cap + dynamic capacity

**Use case:** UC-SC-140–141, UC-SC-134–137 (group scope)
**Goal:** Port MTO day-cap reservation, dynamic capacity, eligible-dates API to group scope when pool exists.

**Acceptance criteria:**
- [ ] Group day-cap lock + increment; sums slices across offerings in group.
- [ ] CMC-164 regression test still passes at group scope.
- [ ] Concurrency test: two locations same date, one slot.
- [ ] Eligible dates per offering still correct (location hours differ).

**Depends on:** T3.x-SGC-4

---

### T3.x-SGC-6 — P12 + edge-case integration

**Use case:** UC-P-10, UC-P-06b
**Goal:** Group summary, partial cancel/delete, pause, archive; verification gate.

**Acceptance criteria:**
- [ ] P12 shows shared cap on group header when pool exists (not per row).
- [ ] Delete all removes pool; single-row delete rules documented and tested.
- [ ] M7 same-day sibling-location warning when applicable.
- [ ] `npm run build`, `npm run lint`, `npm run test` pasted in PR.

**Depends on:** T3.x-SGC-5

---

### T3.3 — Batch lifecycle jobs (open, close, ready transitions)

**Use case:** UC-S-01, UC-S-02, UC-SC-109, UC-SC-118, UC-SC-120
**Goal:** Batches transition automatically from `scheduled` to `open` to `closed`. Producer manually marks `ready`. Jobs are idempotent.

**Acceptance criteria:**
- [x] Batch open job (every minute): `scheduled → open` at `open_ts`. Fires keyword alerts for matching product names + product subscription notifications. Idempotent.
- [x] Batch close job (every minute): `open → closed` at `close_ts`. Idempotent.
- [x] Producer "mark ready" action: manual transition `open` or `closed → ready`. Sets `ready_actual_ts`. Notifies members with orders.
- [x] Producer UI: batch management (P11 in `docs/ui.md`) with status, orders, "Mark ready" action.
- [x] All constraint use cases above pass.

**Spec sections:** §5.3, §6.5, §14, `docs/ui.md` P11
**Verification:** Create a batch with `open_ts` 1 minute in the future; verify it opens after 1 minute; verify keyword alerts fire; mark ready and verify members notified.

---

### T3.4 — Batch pause, close early, cancel, and cascade

**Use case:** UC-P-08, UC-SC-20, UC-SC-115
**Goal:** Producers can pause, close early, or cancel batches. Cancellation cascades to orders, queue entries, and bids per §5.3.

**Acceptance criteria:**
- [x] Pause: new orders blocked; existing orders unaffected; open bid cancelled (bids lost, bidders notified, stock released).
- [x] Close early: new orders blocked; existing orders unaffected.
- [x] Cancel: orders cancelled (ordered + ready), queue entries cancelled, bids cancelled, stock released, all affected members + producer notified.
- [x] Producer UI: pause, close early, cancel actions on P11.
- [x] Producer UI: delete and archive on P11 when eligible; redirect to product detail after success (UC-P-26).
- [x] Archived batches hidden from producer batch lists and member buyable catalog (§5.3).
- [x] Confirmation dialogs (per `docs/ui.md` §3.11) with consequence summaries.
- [x] Constraint UC-SC-129, UC-SC-130 pass.
- [x] All constraint use cases above pass.

**Spec sections:** §5.3, §6.5, `docs/ui.md` P11
**Verification:** Pause a batch with an open bid → bid cancelled, bidders notified; cancel a batch with orders and queue entries → all cascaded, notifications sent.

---

### T3.x-MTO-1 — MTO spec (approved design / use cases / UI)

**Use case:** UC-P-05 (MTO paths), UC-B-41, UC-B-42, UC-SC-134–137
**Goal:** Founder-approved MTO offering + member pickup date spec merged into `docs/design.md`, `docs/use-cases.md`, `docs/ui.md`, and this task chain.

**Acceptance criteria:**
- [ ] §5.3 / §5.20 document offering vs materialized slice, `lead_time_days`, `max_units_per_pickup_day`, `max_pickup_days_ahead` + `SystemConfig.mto_max_pickup_days_ahead` (default 60), eligible-date algorithm and horizon.
- [ ] UC-P-05 MTO alternates; UC-B-41/42; UC-SC-134–137 constraint cases.
- [ ] P9 / M5 / M6 MTO fields and pickup picker documented.
- [ ] Delta archived/superseded in Project store (`mto-spec-delta-for-approval.md` → APPROVED).

**Spec sections:** §5.3, §5.20, §6.2, §6.5, §7.2–7.3, §17, `docs/use-cases.md`, `docs/ui.md` P9, M5, M6
**Depends on:** Founder approval (complete)
**Blocks:** T3.x-MTO-2

---

### T3.x-MTO-2 — Schema (human-approved migration)

**Use case:** §5.20, UC-SC-134–137
**Goal:** Prisma migration: `Batch.lead_time_days`, `max_units_per_pickup_day`, `max_pickup_days_ahead`, `source_offering_batch_id`; `SystemConfig.mto_max_pickup_days_ahead`; optional `MtoOfferingDayCap` (or equivalent lock target). **No application logic until migration approved.**

**Acceptance criteria:**
- [ ] Migration SQL reviewed; rollback noted.
- [ ] `npm run build` passes with new schema types only (stubs OK).

**Depends on:** T3.x-MTO-1
**Blocks:** T3.x-MTO-3

---

### T3.x-MTO-3 — Offering batch create (producer API + P9 + wizard)

**Use case:** UC-P-05 (MTO paths), UC-SC-* validation from batch create
**Goal:** MTO offering create without `pickupDate`; `batch` mode unchanged.

**Acceptance criteria:**
- [ ] MTO create requires `lead_time_days`; rejects `pickupDate` on offering.
- [ ] `max_units_per_pickup_day` optional, validated `> 0` when set; `max_pickup_days_ahead` optional, validated `> 0` when set.
- [ ] Listing `open_ts`/`close_ts` validation split from pickup-derived schedule.
- [ ] Producer UI P9 + wizard step 3 MTO field split.
- [ ] Tests: MTO validation errors A5–A7; `batch` mode regression.

**Depends on:** T3.x-MTO-2
**Blocks:** T3.x-MTO-4

---

### T3.x-MTO-4 — Eligible pickup dates API

**Use case:** UC-B-41 (read path), UC-SC-135, UC-SC-136
**Goal:** Server default + eligible dates for MTO checkout.

**Acceptance criteria:**
- [ ] `GET …/eligible-pickup-dates?offeringBatchId=&quantity=` returns `{ defaultDate, eligibleDates[], disabledReasons? }`.
- [ ] Default = earliest eligible within horizon; skips cap-full days.
- [ ] DST + producer TZ tests (AGENTS.md §1).
- [ ] Horizon uses offering override or `SystemConfig.mto_max_pickup_days_ahead`.

**Depends on:** T3.x-MTO-3
**Blocks:** T3.x-MTO-5

---

### T3.x-MTO-5 — Member M5/M6 MTO UX

**Use case:** UC-B-42, UC-B-41
**Goal:** Product detail offering section; checkout date picker.

**Acceptance criteria:**
- [ ] M5 MTO section + mixed product UX; M6 pickup date control.
- [ ] Disabled cap-full / horizon days match API.
- [ ] Sticky CTA updates with selected date; mobile-first per `docs/ui.md`.

**Depends on:** T3.x-MTO-4
**Blocks:** T3.x-MTO-6

---

### T3.x-MTO-6 — Order create: materialize slice + dual reservation

**Use case:** UC-B-41, UC-SC-134, UC-SC-137
**Goal:** Transactional find-or-create slice, stock + day-cap lock.

**Acceptance criteria:**
- [ ] `POST /api/orders` accepts `offeringBatchId` + `pickupLocalDate`; materializes slice; attaches order.
- [ ] Specific errors for day cap vs sold out vs ineligible vs beyond horizon.
- [ ] Concurrency test: two commits, one slot on day `d` — one success, one failure.
- [ ] Producer P11/P13 and reminders work on slice batches (smoke/regression).

**Depends on:** T3.x-MTO-5
**Blocks:** T3.x-MTO-7

---

### T3.x-MTO-7 — Pause/close offering + keyword/subscription hooks

**Use case:** UC-P-08, §5.20
**Goal:** Offering lifecycle blocks checkout; alerts on offering open.

**Acceptance criteria:**
- [ ] Paused/closed offering blocks checkout (`isBatchAcceptingOrders`).
- [ ] Keyword alert + product subscription fire on offering `open` (test or checklist).
- [ ] Verification gate on all MTO implementation tasks.

**Depends on:** T3.x-MTO-6

---

## Phase 4: Order model and checkout

### T4.1 — Order creation and checkout flow

**Use case:** UC-B-05, UC-SC-01, UC-SC-02, UC-SC-03, UC-SC-06, UC-SC-08, UC-SC-13, UC-SC-23, UC-SC-33, UC-SC-34, UC-SC-78, UC-SC-96
**Goal:** Members can buy products (pickup or delivery) with fulfillment, payment preference, and optional note. Order per (member, producer, batch).

**Acceptance criteria:**
- [x] Order creation API: `POST /api/orders`. Scoped to one batch.
- [x] Stock reserved with row-locking.
- [x] Delivery fee = max of effective fees across items; shown next to delivery radio ("Delivery — $5.00" or "Delivery — Free").
- [x] Delivery eligibility: member ZIP in effective list AND all items delivery-eligible.
- [x] Payment preference: cash / trade / either. Trade requires note (422 if empty).
- [x] Order confirmation page (M7 in `docs/ui.md`).
- [x] Checkout UI (M6 in `docs/ui.md`).
- [x] All constraint use cases above pass.

**Spec sections:** §5.2, §5.11, §7.3, `docs/ui.md` M6, M7
**Verification:** Buy a product with pickup and cash; buy with delivery and see correct fee; try delivery with ZIP not in radius (pickup only); try trade with empty note (error).

---

### T4.2 — Order detail (member view) with QR codes, handle, copy

**Use case:** UC-B-13, UC-B-14, UC-B-16, UC-B-17, UC-B-43, UC-SC-79, UC-SC-110
**Goal:** Members see full order detail with pickup address (if pickup), QR codes + handles (with copy buttons), timeline, cancellation, and order edit while `ordered`.

**Acceptance criteria:**
- [x] Order detail API: `GET /api/orders/{ref}` (member-scoped).
- [x] Full pickup address shown (for pickup); delivery shows ZIP only.
- [x] Copy address to clipboard (with toast).
- [x] Producer phone tappable (`tel:` link).
- [x] QR codes + handles with copy buttons; disclaimer text.
- [x] Timeline of events.
- [x] "Cancel order" action (only if `status = ordered` and batch not closed).
- [x] Member order edit: `PATCH /api/orders/{ref}` while `ordered` (qty, note, MTO date, roving same-day location); `order_updated` producer SMS; M9 edit panel.
- [x] Member UI: M9 in `docs/ui.md`.
- [x] All constraint use cases above pass.

**Spec sections:** §5.3, §5.9, §7.12, §8.2, `docs/ui.md` M9
**Verification:** Open a pickup order → copy address works; open a delivery order → shows ZIP only; attempt cancel after batch close (blocked); edit quantity on open batch → producer SMS; note-only edit → no SMS.

---

### T4.3 — Member activity dashboard

**Use case:** UC-B-12
**Goal:** Members see all orders, bids, and queue entries in tabs.

**Acceptance criteria:**
- [x] Activity API: `GET /api/me/activity` returning orders, bids, queue entries.
- [x] Member UI: M8 in `docs/ui.md` — tabs for Orders / Bids / Queue, active + past sections.
- [x] Tap any row → relevant detail screen.
- [x] Pull-to-refresh works.

**Spec sections:** §7.11, `docs/ui.md` M8
**Verification:** Member with orders, bids, and queue entries sees all three tabs populated; empty tabs show empty states.

---

### T4.4 — Producer order view and settled amount

**Use case:** UC-P-17, UC-P-18, UC-P-19, UC-P-20, UC-P-21, UC-SC-15, UC-SC-18, UC-SC-93
**Goal:** Producers see orders grouped by batch date, mark orders picked up (with settled amount), and cancel orders.

**Acceptance criteria:**
- [x] Producer orders API: `GET /api/producer/orders` (grouped by batch pickup date).
- [x] Order detail with buyer first name, phone, pickup address (or delivery ZIP), payment preference, note, timeline.
- [x] "Mark picked up" dialog: "As confirmed" (default) / "Different amount" with numeric input.
- [x] `settled_amount_cents` and `settled_notes` stored appropriately.
- [x] `picked_up_source = producer` set.
- [x] "Edit settled amount" available after pickup.
- [x] Cancel order (if ordered and batch not closed).
- [x] Producer UI: P13, P14 in `docs/ui.md`.
- [x] All constraint use cases above pass.

**Spec sections:** §5.16, §6.10, §11.8, `docs/ui.md` P13, P14
**Verification:** Mark an order picked up with "As confirmed" → settled = null; with "Different amount $6.00" → settled = 600; edit settled amount after pickup works.

---

### T4.5 — Buyer receipt confirmation and auto-confirm

**Use case:** UC-B-15, UC-S-07, UC-SC-119
**Goal:** Buyers can confirm receipt independently. Orders auto-confirm after `order_auto_confirm_days` (7 days) if neither party acted.

**Acceptance criteria:**
- [x] "Confirm receipt" button on order detail (when `status = ready` and not already confirmed).
- [x] `POST /api/orders/{ref}/confirm-receipt` sets `picked_up_source = buyer`.
- [x] Auto-confirm job: daily; finds ready orders past `order_auto_confirm_days` since `ready_actual_ts`; sets `picked_up_source = auto`; idempotent.
- [x] All constraint use cases above pass.

**Spec sections:** §5.16, §7.12, §14
**Verification:** Buyer confirms → source = buyer; wait 7 days with no action → auto-confirm fires, source = auto; concurrent buyer + auto → only one order.

---

### T4.6 — Transaction trust (double-blind ratings and badges)

**Use case:** UC-B-39, UC-B-38, UC-P-25, UC-S-18
**Goal:** After `picked_up`, buyer and producer rate each other; feedback stays private; public trust badges only.

**Acceptance criteria:**
- [x] `OrderTrustRating` API: submit rating (score 1–5 + optional feedback) for eligible orders only; one row per (order, rater).
- [x] Double-blind until both submit or `trust_rating_window_days` elapses; then reveal to the two parties on order detail only.
- [x] Mutual ratings weight 1.0; one-sided at window close weight 0.5 toward badge math (§5.19).
- [x] `Person.trust_badge_tier` updated by daily job; badge shown on browse, M24, M25; no public scores or feedback text.
- [x] Member profile `/members/{personId}` requires login; producer profile remains public.
- [x] Trade orders use the same rating flow as buy_now.
- [x] Tests for blind state, reveal, and badge weighting edge cases.
- [x] Constraint cases UC-SC-121–UC-SC-128 pass.

**Spec sections:** §5.19, §7.22–§7.24, `docs/ui.md` M25, M26
**Verification:** Complete order → both rate → each sees other's feedback on order only; third member sees badges on browse but not feedback; one-sided rate at window end applies half weight.

---

## Phase 5: Bid system

### T5.1 — Bid lot creation and management

**Use case:** UC-P-14, UC-P-15, UC-P-16, UC-SC-28, UC-SC-29, UC-SC-30, UC-SC-31, UC-SC-58, UC-SC-59, UC-SC-61, UC-SC-98
**Goal:** Producers can create bid lots on `batch` mode batches, with quantity, reserve, end time, and confirm window. Stock reserved on open.

**Acceptance criteria:**
- [x] `Auction` CRUD API: `POST /api/auctions`, `PATCH`, `DELETE` (cancel).
- [x] Validate: `ends_ts + confirm_window_hours ≤ batch.close_ts`; batch.mode = batch; no existing open bid; quantity ≤ available; confirm window between min (1) and default (24).
- [x] Stock reserved on bid open (row-locking); released on cancel.
- [x] Producer UI: bid management (P21 in `docs/ui.md`) — create form, view bids, cancel with reason.
- [x] All constraint use cases above pass.

**Spec sections:** §5.4, §6.9, `docs/ui.md` P21
**Verification:** Create a bid lot with quantity 3, reserve $20, ends 2 hours before batch close; verify stock reserved; attempt quantity > available (rejected); attempt ends_ts + confirm window > close_ts (rejected).

---

### T5.2 — Bidding (member) and rebid

**Use case:** UC-B-06, UC-B-07, UC-SC-25, UC-SC-26, UC-SC-27, UC-SC-41, UC-SC-42, UC-SC-60, UC-SC-99, UC-SC-109
**Goal:** Members can place bids, see "Outbid" state with inline rebid form, and confirm race condition handling.

**Acceptance criteria:**
- [x] `POST /api/bids` with amount validation: ≥ current high + $1.00 (or ≥ reserve if first bid).
- [x] Bids after `ends_ts` rejected at API (clock authority, not job).
- [x] Producer cannot bid on own product (403).
- [x] Member UI: bid detail (M11 in `docs/ui.md`) with inline rebid form when outbid.
- [x] After bid placement: screen refreshes in place, toast "Bid placed," form hides if winning.
- [x] Race condition: "Someone placed a higher bid. Current high is $X.XX. Try again."
- [x] Minimum bid shown in UI ("Minimum bid: $X.XX").
- [x] All constraint use cases above pass.

**Spec sections:** §5.4, §7.13, §11.5, `docs/ui.md` M11
**Verification:** Bid $15 on a lot with current high $10 → accepted; bid $11 → rejected (below min); bid after `ends_ts` → rejected; producer bidding on own → 403.

---

### T5.3 — Bid close, confirmation window, and expiry

**Use case:** UC-S-03, UC-S-04, UC-B-08, UC-SC-17, UC-SC-91, UC-SC-101
**Goal:** Bids close at `ends_ts`. Provisional winner confirms within `confirm_window_hours`. Expiry passes to next bidder.

**Acceptance criteria:**
- [x] Bid close job (every minute): `open → closed` at `ends_ts`. Determines outcome: no bids → no winner (stock released); below reserve → no winner (stock released); ≥ reserve → provisional winner + SMS with confirmation link.
- [x] Winner confirmation: within `confirm_window_hours` → `won`, order created with `sale_channel = auction`, stock committed.
- [x] Expiry job (every 5 minutes): lapses unconfirmed winners; next-highest bidder notified; stock stays reserved.
- [x] Member UI: bid detail shows confirmation action when provisional winner.
- [x] All constraint use cases above pass.

**Spec sections:** §5.4, §7.5, §14, `docs/ui.md` M11
**Verification:** Close a bid with a valid high bid → provisional winner SMS; winner confirms → order created; expiry if not confirmed → next bidder notified.

---

### T5.4 — Bid coexistence with buy-now and trade

**Use case:** UC-SC-24, UC-SC-25
**Goal:** Buy-now and trade are unavailable when a bid has active bids.

**Acceptance criteria:**
- [x] Order creation rejects `sale_channel = buy_now` or `trade` when batch has an active bid (409).
- [x] Product detail (member view) shows buy-now and trade disabled with reason.
- [x] After bid cancel/close without winner, buy-now and trade become available again.
- [x] All constraint use cases above pass.

**Spec sections:** §5.4, §11.1, `docs/ui.md` M5
**Verification:** Create bid lot with active bids; attempt buy-now → 409; cancel bid; buy-now available again.

---

**End of Part 1 (Phases 1–5).**

Part 2 (Phases 6–10) follows in the next message.
## Phase 6: Queue and trade

### T6.1 — Queue system: join, targeting, promotion, expiry

**Use case:** UC-B-10, UC-B-11, UC-S-05, UC-S-06, UC-SC-14, UC-SC-32, UC-SC-46, UC-SC-97, UC-SC-100, UC-SC-111, UC-SC-114
**Goal:** Members can queue for products. Entries promote FIFO on batch open (specific-date first, then no-date). Specific-date entries expire after 30 days.

**Acceptance criteria:**
- [x] `QueueEntry` CRUD API: `POST /api/queue`, `DELETE /{id}` (leave).
- [x] Join: requires product; optional `target_date`. Rejected if member already has an active entry for the product (UC-SC-14). Rejected on uncapped `made_to_order` batch (UC-SC-32).
- [x] Position assigned FIFO per product with row-locking (UC-SC-100).
- [x] Queue promotion job (fires on batch open, via UC-S-01 extension):
  - Specific-date entries matching the batch's pickup date promote first (FIFO).
  - Then no-date entries promote FIFO.
  - Up to `production_quantity` promotions.
  - Skip entries whose requested quantity exceeds remaining stock (UC-SC-46).
  - Each promotion creates an order (`sale_channel = queue`), reserves stock, notifies member (transactional SMS).
- [x] Queue expiry job (daily): specific-date entries with no matching batch after 30 days → `expired`; member notified (UC-SC-114).
- [x] Member UI: join queue from product detail (sold-out state), queue detail (M10 in `docs/ui.md`), leave queue from My activity.
- [x] All constraint use cases above pass.

**Spec sections:** §5.5, §7.9, §7.10, §14, `docs/ui.md` M10
**Verification:** Queue for a sold-out product; batch opens with 2 available → first 2 queue entries promoted; specific-date entry for a date that never opens → expires after 30 days.

---

### T6.2 — Product trade flow

**Use case:** UC-B-09
**Goal:** Members can place a product trade offer via a product's trade channel.

**Acceptance criteria:**
- [x] Trade order creation: `sale_channel = trade`, `payment_preference = trade`, optional note.
- [x] Blocked when batch has an active bid (UC-SC-24).
- [x] Delivery eligibility checked (pickup if not eligible).
- [x] Producer notified by SMS.

**Spec sections:** §7.6, §11.4
**Verification:** Place a trade offer on a trade-enabled product; verify order created with `sale_channel = trade`; verify blocked when bid is active.

---

### T6.3 — Multi-skill trade flow

**Use case:** UC-B-28, UC-B-29, UC-P-13, UC-SC-35, UC-SC-36, UC-SC-72, UC-SC-88
**Goal:** Producers manage skills-wanted entries. Members browse and offer to trade referencing one or more entries from the same producer.

**Acceptance criteria:**
- [x] `SkillWanted` CRUD API: `POST /api/skills-wanted`, `PATCH /{id}`, `DELETE /{id}` (soft-delete).
- [x] Skill required; description ≤ 300 chars.
- [x] Adding a new entry triggers keyword alerts for matching members.
- [x] Producer UI: skills wanted management (P20 in `docs/ui.md`).
- [x] Member skills browse (M12 in `docs/ui.md`): all active entries across producers, grouped by producer, multi-select within same producer.
- [x] "See all" from product page opens M12 filtered to that producer.
- [x] Offer trade flow (M14): selected skills, required note, fulfillment choice, optional product dropdown. Order created with `OrderSkillWanted` rows (same producer).
- [x] Reject trade with no `OrderSkillWanted` rows (UC-SC-35).
- [x] Reject multi-skill trade spanning multiple producers (UC-SC-36).
- [x] Producer notified by SMS listing all skills.
- [x] All constraint use cases above pass.

**Spec sections:** §5.13, §7.7, §7.8, `docs/ui.md` M12, M14, P20
**Verification:** Producer adds 2 skills; member selects both → offer trade with both skills; verify order has 2 `OrderSkillWanted` rows; try selecting skills from 2 producers → rejected.

---

## Phase 7: SMS notifications

### T7.1 — SMS infrastructure and notification taxonomy

**Use case:** UC-S-11, UC-SC-102, UC-SC-103
**Goal:** Twilio is integrated. Transactional vs. marketing taxonomy is enforced. Rate limits and digest behavior work.

**Acceptance criteria:**
- [x] Twilio SDK integrated; `SmsMessage` logged for every send (with provider_sid, direction, status).
- [x] Outbound SMS service with template rendering.
- [x] Taxonomy: transactional (no rate limit) vs. marketing (10/day cap; 5/day keyword sub-limit).
- [x] Digest: when over limit, one SMS lists count + first 3 items + link.
- [x] Quiet hours respected (default 9pm–8am per member timezone).
- [x] `STOP` / `HELP` / `START` compliance keywords handled: `STOP` opts out of marketing (transactional still sent); `HELP` returns contact info + app link; `START` re-subscribes.
- [x] A2P 10DLC registration completed (or mock in dev).
- [x] All constraint use cases above pass.

**Spec sections:** §8.1, §8.3, §8.4, §13
**Verification:** Send a marketing SMS beyond 10/day → digest fires; transactional SMS fires beyond 10; `STOP` blocks marketing but not transactional; quiet hours respected.

---

### T7.2 — SMS templates for all triggers

**Use case:** All SMS-related use cases
**Goal:** All SMS templates from §8.2 are implemented and fire on the correct triggers.

**Acceptance criteria:**
- [x] All templates from §8.2 implemented with correct variable substitution.
- [x] Triggers wired: order created, trade offer, queue join, queue promoted, batch ready (pickup), batch ready (delivery), pickup reminder, new high bid, bid closed (winner/next bidder/no winner), bid cancelled, buy-now closed bid, batch/skills keyword matches, new batch of subscribed product, keyword digest, plan expiring, plan expired, batch cancelled, producer approved, producer denied.
- [x] SMS copy uses "Bid" (user-facing) not "Auction."
- [x] Links resolve to correct deep link targets.
- [x] SMS in All mode includes grouping label ("New in Livestock: ...").

**Spec sections:** §8.2
**Verification:** Trigger each of the 24 templates; verify copy, variables, and links are correct.

---

### T7.3 — Keyword alerts and product subscriptions

**Use case:** UC-B-19, UC-B-20, UC-B-21, UC-B-22, UC-B-23, UC-S-08, UC-S-09, UC-S-17, UC-SC-11, UC-SC-69, UC-SC-102, UC-SC-103
**Goal:** Members can create keyword alerts and subscribe to products. Keyword notifications fire on batch open and skills-wanted creation (not on product publish).

**Acceptance criteria:**
- [x] `KeywordAlert` CRUD: `POST /api/settings/keywords`, `PATCH /{id}` (pause), `DELETE /{id}`. Max 20.
- [x] `ProductSubscription` CRUD: `POST /api/settings/subscriptions`, `DELETE /{id}`.
- [x] Keyword alerts fire on: batch open (any new open batch for a product with keyword in name), skills-wanted creation (producer-created only, keyword in skill). Product publish does not fire keyword alerts.
- [x] Grouping-agnostic; SMS includes grouping label.
- [x] Rate limits: 5/day keyword sub-limit; 10/day marketing cap; digest beyond.
- [x] Product subscriptions fire on every new batch of that product (counts toward 10/day).
- [x] Daily reset job for keyword alert counters.
- [x] Member UI: keyword alerts (M20 in `docs/ui.md`), product subscription from product detail (M5 "Notify me"), SMS preferences (M19).
- [x] All constraint use cases above pass.

**Spec sections:** §5.6, §7.15, §8.2, §14, `docs/ui.md` M19, M20
**Verification:** Add keyword "milk"; producer saves milk product as draft → no alert; producer **publishes** → no keyword alert; re-save active product → no alert; producer opens new milk batch → keyword alert fires; subscribe to product → fires on new batch; exceed 10 marketing SMS → digest.

---

### T7.4 — Pickup reminders and OTP rate limits

**Use case:** UC-S-10, UC-SC-106, UC-SC-107
**Goal:** Pickup reminders fire on the morning of pickup window. OTP rate limits are enforced.

**Acceptance criteria:**
- [x] Pickup reminder job (daily at 8am per batch timezone): finds batches where `ready_actual_ts` is set and `pickup_window_start` is today; sends reminder SMS to members with orders in `ready` status. No reminder for cancelled batches.
- [x] OTP rate limits: 5 sends/hour/phone; 10 verification attempts/code; uniform error responses (don't reveal registration status).
- [x] All constraint use cases above pass.

**Spec sections:** §5.16, §8.2, §14
**Verification:** Simulate a ready batch with pickup window today → reminders fire; request 6 OTPs in one hour → 6th rejected; wrong OTP 11 times → lockout.

---

## Phase 8: Admin

### T8.1 — Admin authentication and Triage

**Use case:** UC-A-01, UC-A-02, UC-A-19
**Goal:** Admin signs in via separate auth route. Triage aggregates open items and signals.

**Acceptance criteria:**
- [x] `/admin/signin` route with admin guard; non-admin → 403; no admin → seed script provides first admin (per T1.1).
- [x] Triage page (A2 in `docs/ui.md`): open items (producer requests, disputes, past-due producers, trials ending in 7 days) + signals (bid collusion flags, queue cancel flags, job failures, SMS delivery alerts). **No flagged product-review queue** (transaction trust per §5.19).
- [x] Each item links to the relevant management screen.
- [x] Admin UI: A2 in `docs/ui.md`.

**Spec sections:** §9.16, §10, `docs/ui.md` A1, A2
**Verification:** Sign in as admin → Triage loads; sign in as member → 403; create a producer request → appears in Triage.

---

### T8.2 — Producer approval with denial notification and transparency

**Use case:** UC-A-03, UC-B-24, UC-B-35, UC-B-36, UC-A-18
**Goal:** Admin approves or denies producer applications with reason. Applicant notified. Transparency panel shows approval metrics.

**Acceptance criteria:**
- [x] Producer request flow: member submits (UC-B-24); admin approves/denies with required reason; `AdminAction` logged.
- [x] Approval: producer role granted; welcome email.
- [x] Denial: email with reason and appeal path (founder contact via email or feedback board).
- [x] Denials cannot be reopened by applicant (appeal is via founder).
- [x] Transparency panel (A21 in `docs/ui.md`): last 90 days, application count, approval rate (approved / (approved + denied)), median time-to-decision, approved/denied/pending counts. Visible to all visitors.
- [x] All constraint use cases above pass.

**Spec sections:** §6.1, §9.1, §9.15, §7.20, §7.21, `docs/ui.md` A21
**Verification:** Submit producer request; approve → producer role granted, email sent; submit another; deny with reason → email sent with reason; transparency panel shows correct counts.

---

### T8.3 — User management (remove, promote, demote, founder transfer)

**Use case:** UC-A-04, UC-A-05, UC-A-06, UC-SC-47, UC-SC-48, UC-SC-49, UC-SC-84, UC-SC-85, UC-SC-86, UC-SC-87
**Goal:** Admin manages users: remove members/producers with cascade, promote/demote admins, transfer founder role.

**Acceptance criteria:**
- [x] Users list (A3 in `docs/ui.md`) and user detail (A4 in `docs/ui.md`).
- [x] Remove member: cascade per §9.2 (orders cancelled, queue entries cancelled, bids lost, keyword alerts deleted, product subscriptions deleted, QRs soft-deleted, feedback anonymized).
- [x] Remove producer: cascade per §9.2 (batches cancelled, bids cancelled, products paused, etc.).
- [x] **Revoke producer** (§9.2.1, UC-A-21): user detail action + `POST /api/admin/users/[id]/revoke-producer`; producer cascade only; member retained; email notice.
- [x] Promote/demote admin with reason. Last admin cannot be demoted. Founder cannot be demoted.
- [x] Founder transfer: select target admin, reason, second confirmation, emails.
- [x] All constraint use cases above pass.

**Spec sections:** §9.2, §9.3, §9.3.1, §10, `docs/ui.md` A3, A4, A22
**Verification:** Remove a member with active orders → all cancelled; attempt demote last admin → blocked; attempt demote founder → blocked; transfer founder → both emailed.

---

### T8.4 — Batch, order, bid, and media management (admin override)

**Use case:** UC-A-07, UC-A-08, UC-A-09, UC-A-10, UC-A-11, UC-A-20, UC-SC-20, UC-SC-115
**Goal:** Admin can view all orders/batches/bids/queues and cancel batches, remove product media, remove QR codes, void fraudulent trust ratings.

**Acceptance criteria:**
- [x] Admin "All orders", "All batches", "All bids", "All queues", "Keyword alerts" views — read-only.
- [x] Full producer pickup addresses visible; buyer ZIP on delivery orders.
- [x] Cancel batch with reason → cascade per §5.3; members + producer notified.
- [x] Remove product media with reason.
- [x] Remove payment QR with reason.
- [x] Void trust ratings on order (UC-A-20): reason required; sets `voided_ts`; excluded from badge job; `AdminAction` logged.
- [x] Admin log (A19 in `docs/ui.md`) records all actions.
- [x] All constraint use cases above pass.

**Spec sections:** §9.4, §9.5, §9.6, §9.7, §9.8, `docs/ui.md` A5, A6, A7, A8, A9, A19
**Verification:** Cancel a batch from admin view → orders cancelled, notifications sent; remove media → product updated; verify all actions in audit log.

---

### T8.5 — Disputes and feedback management

**Use case:** UC-A-15, UC-A-16, UC-SC-21, UC-SC-22, UC-SC-39
**Goal:** Admin manages disputes (investigating, resolve, dismiss, mark no-show, cancel order) and feedback (status changes, admin note).

**Acceptance criteria:**
- [x] Disputes list and detail (A11, A12 in `docs/ui.md`).
- [x] Actions: set investigating, resolve (with resolution note), dismiss (with reason), mark no-show, cancel order. All require reason.
- [x] Resolved disputes cannot be reopened (UC-SC-21).
- [x] Feedback management (A13 in `docs/ui.md`): status changes with reason, admin note edits.
- [x] Feedback cannot be deleted; only marked `declined`.
- [x] All constraint use cases above pass.

**Spec sections:** §9.12, §9.13, `docs/ui.md` A11, A12, A13
**Verification:** Open a dispute → resolve with note; attempt reopen (blocked); change feedback status → admin log updated.

---

### T8.6 — Producer plans and SystemConfig

**Use case:** UC-A-12, UC-A-13, UC-P-23, UC-S-15, UC-SC-82
**Goal:** Admin manages producer plans. Founder edits SystemConfig. Plan expiry notification fires.

**Acceptance criteria:**
- [x] Subscriptions/plans view (A14 in `docs/ui.md`): list all producers with plan status, filter by past-due.
- [x] Actions: set paid-through date, set tier to paid, set tier to free. All require reason; `AdminAction` logged; SMS to producer.
- [x] Plan expiry check job (daily at midnight): recompute effective tier; send "plan expired" and "plan expiring soon" (T-14) SMS.
- [x] SystemConfig editor (A20 in `docs/ui.md`, founder only): all fields from §17. Changes apply immediately (media caps to new uploads only). `AdminAction` logged.
- [x] Non-founder → 403 (UC-SC-82).
- [x] Producer UI: My plan (P19 in `docs/ui.md`) read-only.
- [x] All constraint use cases above pass.

**Spec sections:** §5.12, §9.9, §9.10, §17, `docs/ui.md` A14, A20, P19
**Verification:** Set a producer's paid_through_ts to past → effective tier reverts to free, existing media preserved; founder edits SystemConfig → changes apply; non-founder → 403.

---

### T8.7 — Bid collusion and queue cancel flags

**Use case:** UC-A-19, UC-S-16
**Goal:** Daily job computes flags. Triage surfaces them for admin investigation.

**Acceptance criteria:**
- [x] Bid collusion job (daily): find bidder-producer pairs where bidder won ≥3 bids from same producer with ≥2 resulting orders cancelled or never picked up (`bid_collusion_threshold_wins`=3, `bid_collusion_threshold_cancellations`=2). Create flag.
- [x] Queue cancel job (daily): find members who joined/cancelled same product's queue ≥3 times in 30 days (`queue_cancel_flag_threshold`=3, `queue_cancel_flag_window_days`=30). Create flag.
- [x] Flags appear in Triage Signals card.
- [x] Admin can view flags, investigate (linked bids/orders), dismiss.
- [x] No public metric; no automated enforcement.
- [x] All constraint use cases above pass.

**Spec sections:** §5.16, §9.16, §14
**Verification:** Simulate a bidder who wins 3 bids from same producer with 2 cancelled orders → flag appears; simulate queue cancel 3 times → flag appears.

---

## Phase 9: Feedback, Support, Skills, Anti-gaming

### T9.1 — Feedback board

**Use case:** UC-B-30, UC-B-31, UC-B-32, UC-B-33, UC-SC-10, UC-SC-37, UC-SC-38, UC-SC-39, UC-SC-70, UC-SC-71, UC-SC-75, UC-SC-108
**Goal:** Members submit, upvote, and edit/delete feedback within 24h. Rate limit 20 votes/day. Admin manages status.

**Acceptance criteria:**
- [x] `Feedback` CRUD: `POST /api/feedback`, `PATCH /{id}`, `DELETE /{id}` (only within 24h and status `open`).
- [x] `FeedbackVote` API: `POST /api/feedback/{id}/vote` (upvote), `DELETE` (remove vote).
- [x] One vote per member per item (unique constraint).
- [x] Up-only, anonymous.
- [x] Vote rate limit: 20/day (429 beyond).
- [x] Declined items: votes disabled.
- [x] Submit form (M16 in `docs/ui.md`) includes note: "This is for platform improvements. To reach a specific producer, contact them directly."
- [x] Member UI: feedback board (M15 in `docs/ui.md`), submit (M16).
- [x] Admin: feedback management (A13 in `docs/ui.md`).
- [x] All constraint use cases above pass.

**Spec sections:** §5.14, §7.18, §7.19, `docs/ui.md` M15, M16, A13
**Verification:** Submit feedback → appears at top; upvote → score increments; upvote 21 times → 21st blocked; edit after 24h → blocked; admin marks declined → votes disabled.

---

### T9.2 — Support the community modal

**Use case:** UC-B-27
**Goal:** Public modal shows founder's QR codes + handles and funding goal.

**Acceptance criteria:**
- [x] Support modal (M22 in `docs/ui.md`) accessible from Home banner (logged in or not).
- [x] Shows founder QR codes + handles (with copy buttons) + disclaimer.
- [x] Funding goal shown if `support_funding_enabled` = true: "Goal: $X for [period label]. Raised so far: $Y." Progress bar if target > 0.
- [x] Founder updates raised-so-far via SystemConfig (A20).
- [x] Modal hidden if `support_modal_enabled` = false.
- [x] All constraint use cases above pass.

**Spec sections:** §5.9, §7.11, `docs/ui.md` M22
**Verification:** Enable funding, set target $600, raised $340 → progress bar shows 56.7%; disable funding → no goal shown; founder has no QRs → "contact founder" message.

---

### T9.3 — Payment QR codes with handles

**Use case:** UC-B-25, UC-B-26, UC-SC-12, UC-SC-68, UC-SC-73, UC-SC-74, UC-SC-104
**Goal:** Members and producers upload QR codes with optional handles. QR + handle shown on order detail and Support modal (not product pages).

**Acceptance criteria:**
- [x] `PaymentQR` CRUD: `POST /api/settings/qr`, `DELETE /{id}` (soft-delete).
- [x] Upload via MediaUpload (`kind = qr`): client resize, signed URL, Sharp variants, max 2 MB processed.
- [x] Optional `handle` (≤100 chars); optional label and note.
- [x] Max 10 QRs per person (409 beyond).
- [x] Display: order detail (M9) and Support modal (M22) show QR + handle + copy button. Product page shows platform labels only (no QR, no handle).
- [x] Disclaimer everywhere QRs are shown.
- [x] Member UI: payment QR codes settings (M21 in `docs/ui.md`).
- [x] All constraint use cases above pass.

**Spec sections:** §5.9, §7.16, `docs/ui.md` M21
**Verification:** Upload a Venmo QR with handle @rosasfarm → appears on order detail; attempt upload 11th QR → blocked; verify product page shows "Accepts: Venmo" only.

---

### T9.4 — Anti-gaming: buyer receipt, feedback rate limit, OTP limits

**Use case:** UC-B-15 (already in T4.5), UC-SC-106, UC-SC-107, UC-SC-108
**Goal:** Verified in this phase: feedback vote rate limit, OTP rate limits, buyer receipt confirmation all work end-to-end.

**Acceptance criteria:**
- [x] Feedback vote rate limit (20/day) — implemented in T9.1; verify end-to-end.
- [x] OTP rate limits (5/hour/phone, 10 attempts/code) — implemented in T7.4; verify end-to-end.
- [x] Buyer receipt confirmation (T4.5) — verify from member UI.
- [x] All constraint use cases above pass.

**Spec sections:** §5.16
**Verification:** End-to-end test each anti-gaming mechanism.

---

## Phase 10: Polish and launch

### T10.1 — Mobile performance and accessibility

**Status (main):** Partial — `.github/workflows/ci.yml` runs Lighthouse on seeded routes (`lighthouserc.cjs`: performance/LCP `warn` at 0.85 / 2.5s, accessibility `error` at 0.9). Remaining items need manual UX/a11y pass (`docs/ux-walkthrough-checklist.md`).

**Goal:** Lighthouse mobile ≥85; WCAG 2.1 AA baseline.

**Acceptance criteria:**
- [x] Lighthouse mobile score ≥85 on Home, Browse, Product detail, Order detail, My activity.
- [x] LCP <2.5s on 3G for all above.
- [ ] Touch targets ≥44×44px everywhere.
- [ ] Focus states on all interactive elements.
- [ ] Color contrast meets WCAG AA (4.5:1 for body text).
- [ ] Screen reader labels on icon-only buttons.
- [ ] Modals trap focus; escape closes.
- [x] All forms have associated labels.
- [ ] No layout shift on initial load.

**Verification:** Lighthouse CI runs in the pipeline; manual screen reader test on 3 key flows.

---

### T10.2 — PWA and offline shell

**Goal:** App installable; basic offline shell works.

**Acceptance criteria:**
- [x] `manifest.json` with app name, icons, theme color, start URL.
- [x] Service worker caches the shell and static assets.
- [x] Add-to-home-screen works on iOS Safari and Android Chrome.
- [x] Offline shell shows "You're offline" message with retry.
- [x] No sensitive data cached in service worker.

**Verification:** Install on phone; disable network; verify shell loads with offline message.

---

### T10.3 — Security hardening

**Status (main):** Partial — CSP/HSTS, cookie flags, OTP limits, signed media URLs, and admin audit immutability are in repo + tests (`src/lib/security/*`). Full IDOR HTTP matrix and OWASP ZAP audit are not closed.

**Goal:** All security constraints pass in production.

**Acceptance criteria:**
- [x] HTTPS only; HSTS header set.
- [x] CSP header configured (no inline scripts except with nonce).
- [x] No sensitive data in `localStorage`.
- [x] Cookie flags: `Secure`, `HttpOnly`, `SameSite=Lax`.
- [x] All OTP flows rate-limited (T7.4).
- [ ] All IDOR constraints pass (UC-SC-79 through UC-SC-95).
- [x] Admin log immutable (no delete/update route exists).
- [x] Signed URLs for R2 assets (not public buckets).
- [x] No secrets in client bundle.

**Verification:** Security audit with OWASP ZAP; manual IDOR test on 5 resources.

---

### T10.4 — Seed data and demo

**Goal:** A seeded demo environment for launch preview.

**Acceptance criteria:**
- [x] Seed script creates: 1 founder/admin, 1 producer with 3 products across both groupings, 1 member, 1 batch per product, 1 open bid, 1 skills-wanted entry, 1 feedback item.
- [x] Demo data can be reset with one command.
- [x] Demo can be deployed to a staging environment.

**Verification:** Run seed on empty DB; verify all data present; reset and re-seed.

---

### T9.5 — Problem reports (private bug channel)

**Use case:** UC-B-40, UC-A-22  
**Goal:** Separate private bug/broken-behavior reporting from the public Feedback board (ideas/features stay on M15/M16 per §5.14).

**Acceptance criteria:**
- [x] `ProblemReport` model + migration: `title`, required `description`, optional `page_url`, optional `screenshot_media_upload_id` (optional single screenshot), optional `user_agent` (server-captured), `status` (`open | investigating | resolved | closed`), `admin_note`, `person_id`, timestamps.
- [x] `POST /api/problem-reports` — member session required; validation; 401/403 for anonymous.
- [x] `GET /api/admin/problem-reports` — `requireAdmin`; cursor pagination; 403 for non-admin.
- [x] Admin `PATCH` routes for status and internal admin note with reason; `AdminAction` (`problem_report_moderation`, `target_entity_type = problem_report`).
- [x] Member UI: Settings hub link → M27 `/settings/report-problem` — thank-you state, no SMS; page URL pre-fill on client; copy distinguishes Feedback vs bugs.
- [x] Admin UI: `/admin/problem-reports` in nav; list + inline triage (submitter visible).
- [x] Feedback submit copy unchanged (platform improvements / feature requests only).
- [x] Tests: member submit auth, validation, admin list 403, user-agent forwarding on POST; screenshot optional on submit; reject foreign screenshot upload id.
- [x] Spec updates: `docs/design.md` §5.21, §7.25, §9.12.1; `docs/ui.md` M17/M27, A13a; `docs/use-cases.md` UC-B-40, UC-A-22.

**Spec sections:** §5.14, §5.21, §7.25, §9.12.1, `docs/ui.md` M27, A13a  
**Verification:** Sign in as member → Settings → Report a problem → submit → thank-you; item absent on `/feedback`; sign in as admin → Problem reports → see submitter and body; change status with reason → audit log entry; non-admin `GET /api/admin/problem-reports` → 403.

---

### T10.5 — Production launch checklist

**Status (main):** Open — `docs/production-runbook.md` and `docs/production-launch-checklist.md` map repo vs ops owners; `vercel.json` cron paths match `POST /api/cron/*`. Production domain, media/SMS accounts, legal copy, backups, and prod smoke remain operator work.

**Goal:** Everything is ready for real users.

**Acceptance criteria:**
- [ ] Production domain configured with HTTPS.
- [ ] Production Postgres provisioned; migrations applied.
- [ ] Production R2 bucket; production Mux account.
- [ ] A2P 10DLC registration completed; Twilio number active.
- [ ] Environment variables set in Vercel.
- [ ] Sentry (or equivalent) error monitoring configured.
- [ ] Backup strategy: daily Postgres backups, R2 versioning.
- [ ] Terms of Service and Privacy Policy pages published (legal review done).
- [ ] Founder has recovery backup documented (second admin knows recovery procedure).
- [x] Runbook documented: how to restore DB, rotate secrets, promote/demote admin, transfer founder.
- [ ] All T10.1–T10.4 items pass on production.

**Verification:** Full end-to-end smoke test on production: sign up as member, order from producer, receive SMS, mark picked up, leave feedback.

---

## Phase 11: Food fulfillment + vendor cart (v1.17)

**Build order:** complete **T11.1–T11.4** and **T11.8** (Case 3) before **T11.5** (vendor cart VC-2) when launch requires member-chosen handoff date for on-hand food. **T11.6–T11.7** may follow VC-2 in same or later PRs. Spec approval: founder 2026-12-29 (Library deltas merged to `docs/*`); Case 3 (T11.8) approved 2026-12-31 (Option B).

### T11.1 — Food fulfillment schema (`food_fulfillment_kind`)

**Use case:** UC-P-30, UC-SC-146  
**Goal:** Add nullable `FoodFulfillmentKind` on `Product` (food only) with API validation.

**Acceptance criteria:**
- [ ] Prisma enum `FoodFulfillmentKind` (`ready_now`, `made_for_pickup`); column on `Product`; migration committed.
- [ ] API rejects non-null kind when `grouping = livestock`.
- [ ] P6/P4 food products: kind selector; livestock hidden.
- [ ] `demo-seed` sets kinds on food SKUs; pre-prod reset documented (no legacy migration assistant).
- [ ] Tests: validation matrix, livestock reject, UC-SC-146 service test.
- [ ] `npm run build`, `npm run lint`, `npm run test` pass.

**Spec sections:** §5.22, §5.20, §6.3, `docs/ui.md` P4, P6  
**Verification:** Create food product with `made_for_pickup`; livestock product cannot set kind.

---

### T11.2 — Food fulfillment producer UX (P7, P9, P10)

**Use case:** UC-P-05, UC-P-06, UC-P-06b  
**Goal:** Ready now / Made for pickup copy, presets, and Advanced roving paths per founder decisions.

**Acceptance criteria:**
- [ ] P7: kind-based CTAs, batch badges, hide food bid/auction UI.
- [ ] P9: fulfillment style for food; ready-now default (one row, next open day, `default_batch_quantity`); MFP without P10 primary link; Advanced roving collapsed.
- [ ] P10: de-emphasized for MFP food; legacy week banner for food per-row qty optional.
- [ ] P9 livestock / legacy food: unchanged mode radio and labels.
- [ ] Tests: food wizard presets, no food auction UI snapshot or route guard.
- [ ] Gate passes.

**Spec sections:** §5.22, §6.5, `docs/ui.md` P7, P9, P10  
**Verification:** Food MFP product → P9 shows lead time, no pickup date; food ready now → qty + next-day pickup default.

---

### T11.3 — Food fulfillment member UX (M5)

**Use case:** UC-B-04, UC-B-42  
**Goal:** Member-facing **READY NOW** / **MADE FOR PICKUP** sections and delivery copy.

**Acceptance criteria:**
- [ ] M5: section titles and sticky CTA copy per §5.22; food bid UI hidden.
- [ ] Livestock M5 unchanged (AVAILABLE DATES, bids when enabled).
- [ ] Tests: product detail service labels for food kinds.
- [ ] Gate passes.

**Spec sections:** §7.2, `docs/ui.md` M5  
**Verification:** Browse food `ready_now` product → READY NOW section; MFP → MADE FOR PICKUP.

---

### T11.4 — Strict one food style per product

**Use case:** UC-SC-146  
**Goal:** API blocks opposing fulfillment listing while non-terminal batches exist on same food SKU.

**Acceptance criteria:**
- [ ] Create/offering/batch APIs enforce strict rule with clear 422 message.
- [ ] Integration test: existing MTO offering blocks new dated batch row and vice versa.
- [ ] Gate passes.

**Spec sections:** §5.22, §5.2  
**Verification:** Food product with open MTO offering → create ready-now batch rejected.

---

### T11.8 — Ready now: member-chosen handoff date (Case 3)

**Use case:** UC-P-05c, UC-B-05c, UC-B-04c, UC-SC-147, UC-SC-148, UC-SC-149, UC-SC-150  
**Goal:** Support on-hand inventory (`ready_now`) with **`BatchCapacityPool`** and member **pickup local date** at checkout (M6), materialized per-date **`batch`** rows at commit — without a third `FoodFulfillmentKind`.

**Depends on:** T11.1 (pool + product kind), T11.2–T11.4 (labels + strict one style). **Complete before T11.5** if vendor cart must carry Case 3 `pickup_local_date` on food lines at launch.

**Acceptance criteria:**
- [ ] Schema (if approved): `BatchCapacityPool.member_picks_handoff_date` boolean default false; migration committed; batch-mode validation at create.
- [ ] P9 food **Case 3** sub-path: on-hand qty, location, listing close, optional `max_pickup_days_ahead`, **optional** `max_units_per_pickup_day` (no default); **no** pickup date at create; `lead_time_days = 0` on pool; does not replace Case 1 default preset.
- [ ] API batch create / pool create rejects Case 3 when product `made_for_pickup` or strict one-style violated (UC-SC-146).
- [ ] Eligible handoff dates API for Case 3 pools: horizon, DOW, `lead_time_days = 0`, pool qty, optional day cap; DST coverage.
- [ ] Order create (+ vendor cart orchestrator hook if T11.5 in same release): lock pool FOR UPDATE; optional `MtoCapacityGroupDayCap`; decrement pool; find-or-create materialized **`batch`** row; reject when pool 0 or cap exceeded.
- [ ] M5: single-card READY NOW pattern for Case 3; sticky **Buy now — choose pickup date**; sold out when pool = 0.
- [ ] M6/M7: pickup date picker + Case 3 copy (on hand vs made-for-pickup); confirmation shows chosen handoff window.
- [ ] P11/P12: materialized per-date rows visible; group header shows shared pool remaining.
- [ ] Integration test: two concurrent orders deplete last pool unit (different pickup dates) — one success, one defined failure (UC-SC-149).
- [ ] Integration test: optional per-day cap blocks date d while pool > 0 and other dates remain (UC-SC-150).
- [ ] `demo-seed`: at least one Case 3 food SKU (e.g. jam on hand, pick your day).
- [ ] `npm run build`, `npm run lint`, `npm run test` pass.

**Spec sections:** §5.3, §5.22, §5.20, §6.5, §7.2–§7.3, `docs/ui.md` M5, M6, M7, P9, P11, P12  
**Verification:** Create Case 3 listing → M5 one card → M6 pick date → order on materialized batch row → pool decrements; second buyer cannot oversell pool.

---

### T11.5 — Vendor cart core (VC-2): Cart, checkout group, orchestrator

**Use case:** UC-B-44, UC-B-45, UC-B-46, UC-SC-142, UC-SC-143, UC-SC-144, UC-SC-145  
**Goal:** Per-producer homogeneous cart, Model A checkout with `VendorCheckoutGroup`, bundled SMS when N > 1.

**Acceptance criteria:**
- [ ] Schema: `Cart`, `CartLine`, `VendorCheckoutGroup`; `Order.checkout_group_id`, `allocated_discount_cents` (nullable).
- [ ] Cart APIs: CRUD lines; reject mixed grouping; reject duplicate `batch_id`; separate buy-now vs trade cart sessions.
- [ ] `POST` vendor checkout: validate at open + revalidate at commit; all-or-nothing; idempotency key; sorted locks.
- [ ] Delivery fees: F2 on group for food-only cart; F1 per order for livestock-only cart.
- [ ] M29, M30, M31 UI; M9/M8 group tags; producer list grouping.
- [ ] SMS: one bundled member + one producer message when `order_count > 1`; no duplicate per-order SMS in that case.
- [ ] Tests: orchestrator rollback, homogeneous grouping, bundle SMS fixture.
- [ ] Gate passes.

**Spec sections:** §5.23, §7.3, §7.3a, `docs/ui.md` M29–M31  
**Verification:** Two products, two batches, one producer → one group, two orders, one member SMS.

**Depends on:** T11.1–T11.3 recommended (M5 add-to-cart labels) before or in parallel only after food copy merged.

---

### T11.6 — Producer cart threshold discount (VC-3)

**Use case:** UC-P-31, UC-B-45  
**Goal:** Single active threshold rule; group snapshot + proportional `allocated_discount_cents`; R1 display after edits.

**Acceptance criteria:**
- [ ] `ProducerCartDiscount` CRUD (producer settings).
- [ ] Checkout computes `subtotal_cents`, `discount_cents`, `discount_rule_snapshot` on group; allocation across orders.
- [ ] M30/M31 show discount lines; trade cart exempt.
- [ ] Tests: allocation remainder, paused rule.
- [ ] Gate passes.

**Spec sections:** §5.23  
**Verification:** Rule 10% off $50+; cart $60 → discount snapshot at commit; footnote on group after qty edit.

**Depends on:** T11.5

---

### T11.7 — Trade cart + cart line editors (VC-4)

**Use case:** UC-B-44, UC-B-09 (trade semantics)  
**Goal:** Trade-only vendor cart with one note; line editors for qty, MTO date, roving row pre-commit.

**Acceptance criteria:**
- [ ] Trade cart mode; same note duplicated on each child order at commit.
- [ ] Line editors per §5.23; MTO multi-date warning in M30.
- [ ] No mixed buy-now + trade checkout (UC-SC-145).
- [ ] Gate passes.

**Spec sections:** §5.23, §4 vendor-cart delta §4–§5  
**Depends on:** T11.5

---

## Summary

| Phase | Tasks | Est. |
|---|---|---|
| 1: Foundation | T1.1–T1.2 | 1 wk |
| 2: Producer setup and product model | T2.1–T2.6 | 2.75 wks |
| 3: Batch refactor | T3.1–T3.4 | 2 wks |
| 4: Order model and checkout | T4.1–T4.6 | 1.75 wks |
| 5: Bid system | T5.1–T5.4 | 1.5 wks |
| 6: Queue and trade | T6.1–T6.3 | 1 wk |
| 7: SMS notifications | T7.1–T7.4 | 1 wk |
| 8: Admin | T8.1–T8.7 | 1.5 wks |
| 9: Feedback, Support, Skills, Anti-gaming | T9.1–T9.5 | 1 wk |
| 10: Polish and launch | T10.1–T10.5 | 1 wk |
| 11: Food fulfillment + vendor cart (v1.17) | T11.1–T11.8 | TBD |
| **Total** | **54 tasks** | **~14.5 weeks + v1.17** |

The estimate has grown from earlier (9–12 weeks) due to the accumulated anti-gaming, admin, and settlement features. If time-to-launch is critical, tasks can be re-prioritized — see the note below.

## Re-prioritization note

**Update (2026-12-13):** **T8.7**, **T9.2**, and **T9.4** are implemented on `main`; do not defer them for v1.15.1.

If launch timeline is tight, defer **ops-only** work under **T10.5** (A2P 10DLC, production secrets, legal review, backup drills) rather than core marketplace features. The core producer → member → pickup loop is feature-complete on `main`; the launch gate is polish sign-off (**T10.1**), security audit breadth (**T10.3**), and production operations (**T10.5**).

---

**End of `docs/tasks.md` v1.17.**

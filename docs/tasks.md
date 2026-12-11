# Task List — Community Food Cooperative v1.16

**Version:** 1.1
**Source spec:** Design Brief v1.16, UI Spec v1.16, Use Cases v1.16
**Status:** Ready for execution

Work tasks **in order**. Do not start a task until the previous one is reviewed and approved. Each task references a use case ID from `docs/use-cases.md` and spec sections from `docs/design.md` and `docs/ui.md`.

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
- [ ] Next.js app (App Router, TypeScript, Tailwind CSS) scaffolded; deploys to Vercel preview.
- [ ] Managed Postgres connected; a health check endpoint confirms DB connectivity.
- [ ] Prisma configured with the initial schema: `Person`, `Role`, `SystemConfig`.
- [ ] Signup page: email, password, display name, phone, optional ZIP; email verification flow (can be a no-op behind a feature flag in dev).
- [ ] Login page; session persisted via secure cookie (NextAuth).
- [ ] `/admin` route protected by a separate guard that requires `role = admin`.
- [ ] `SystemConfig` row seeded at setup with default values from §17.
- [ ] Seed script creates the first admin with both `admin` and `founder` roles.
- [ ] Mobile-first layout: bottom nav placeholder, 360–430px primary design.
- [ ] `npm run build`, `npm run lint`, `npm run test` all pass with at least one smoke test.
- [ ] `AGENTS.md` reviewed; Prisma is the ORM (not Drizzle); the file is updated to reflect this.

**Spec sections:** §2, §9, §10, §13, §17, `docs/ui.md` §2
**Verification:** Deploy preview URL; create a member account; log in; confirm `/admin` returns 403 for non-admin; confirm founder exists in the DB.

---

### T1.2 — Full Prisma schema and migrations

**Use case:** All use cases (foundation for everything)
**Goal:** The complete **v1.16** Prisma schema is defined, migrations run cleanly, and the schema matches `docs/design.md` §5.1.

**Acceptance criteria:**
- [ ] All entities from §5.1 are defined in `schema.prisma`: Person, Role, ProducerProfile, OrderTrustRating, PickupLocation, ProducerPlan, ProducerDeliveryConfig, Product, ProductMedia, ProductChannel, Batch, Auction, Bid, Order, OrderItem, OrderSkillWanted, QueueEntry, SkillWanted, KeywordAlert, ProductSubscription, PaymentQR, MediaUpload, Feedback, FeedbackVote, SystemConfig, AdminAction.
- [ ] All enums defined: role_kind, trust_badge_tier, pickup_location_status, product_status, product_grouping, product_media_kind, product_channel_kind, batch_mode, batch_status, auction_status, bid_status, order_status, payment_pref, sale_channel, fulfillment_kind, queue_entry_status, skill_wanted_status, keyword_alert_status, product_subscription_status, payment_qr_platform, payment_qr_status, media_upload_kind, media_upload_status, feedback_status, admin_action_kind, target_entity_type (incl. `order_trust_rating`).
- [ ] All timestamp conventions applied per §5.20 erratum (created_ts + updated_ts on mutable entities; append-only have creation only; semantically named timestamps where applicable).
- [ ] All unique constraints, foreign keys, and indexes from §5.1 present.
- [ ] `prisma migrate dev` runs cleanly; migration files committed.
- [ ] Seed script creates `SystemConfig` with all defaults from §17 (incl. trust window **14**, badge thresholds per §5.19).
- [ ] No `ProductCapacity` table exists (dropped per §5.20).
- [ ] `SystemConfig` includes `trust_rating_window_days` and trust badge threshold fields (§17).
- [ ] Tests verify that all tables exist and all enum values are correct.

**Spec sections:** §5.1, §5.18, §5.19, §5.20, §17
**Verification:** `prisma migrate dev` succeeds; `prisma studio` shows all tables; count tables equals the expected count from §5.1.

---

## Phase 2: Producer setup and product model

### T2.1 — Pickup locations with recurring hours

**Use case:** UC-P-11, UC-SC-07, UC-SC-54, UC-SC-55, UC-SC-56, UC-SC-62
**Goal:** Producers can create, edit, and soft-delete pickup locations with structured US addresses and recurring weekly hours.

**Acceptance criteria:**
- [ ] `PickupLocation` CRUD API: `POST /api/pickup-locations`, `GET`, `PATCH /{id}`, `DELETE /{id}`.
- [ ] Address validation: street, city, 2-letter US state, 5-digit ZIP all required.
- [ ] `pickup_hours` stored as JSON array of `{day_of_week, start_time, end_time}` in producer timezone.
- [ ] Producer settings UI (P16, P17 in `docs/ui.md`): list, add, edit, delete with form validation.
- [ ] Soft-delete blocked if any active batch references the location; returns 409 with affected batch list.
- [ ] Ownership enforced: producer can only edit their own locations.
- [ ] All constraint use cases above pass.

**Spec sections:** §5.10, §6.6, `docs/ui.md` P16, P17
**Verification:** Create a location with Saturday 9am–12pm hours; attempt delete with active batch (blocked); attempt invalid ZIP (rejected).

---

### T2.2 — Producer getting-started wizard

**Use case:** UC-P-01
**Goal:** New producers see a 3-step wizard (pickup location → first product → first batch) on first login. Skippable; reappears if incomplete.

**Acceptance criteria:**
- [ ] Producer role granted → wizard state stored (e.g., `Person.wizard_completed` boolean or a `ProducerOnboarding` table).
- [ ] Wizard appears on first login as producer (after approval); routes to `/producer/start`.
- [ ] Step 1: create pickup location (reuses T2.1).
- [ ] Step 2: create first product with Layer 1 fields only.
- [ ] Step 3: create first batch (reuses T3.1 when available; placeholder in T2.2 that creates a basic batch).
- [ ] Skip at any step exits wizard; state persists; reappears on next login until complete.
- [ ] Completing all three steps marks wizard complete; never reappears.
- [ ] Progress indicator shows "Step N of 3."

**Spec sections:** §6.2, `docs/ui.md` P1
**Verification:** New producer logs in → wizard appears; skip → wizard reappears next login; complete → wizard doesn't reappear.

---

### T2.3 — Product model and media pipeline

**Use case:** UC-P-02, UC-P-04, UC-B-04, UC-SC-50, UC-SC-51, UC-SC-52, UC-SC-53, UC-SC-64, UC-SC-65, UC-SC-66, UC-SC-67
**Goal:** Producers can create products (Layer 1 + Layer 2) with media, grouping, and channel configuration. R2 and Mux pipelines are functional.

**Acceptance criteria:**
- [ ] `Product` CRUD API: `POST /api/products`, `GET`, `PATCH /{id}`, `DELETE /{id}` (delete blocked if active batches).
- [ ] `ProductMedia` upload: images via R2 (client resize → signed URL → Sharp → variants); video via Mux Direct Upload (`@mux/upchunk`).
- [ ] **Client-side resize:** browser resizes to max 2400px, WebP q80, strips EXIF before upload.
- [ ] **Server-side Sharp:** generates thumb/card/hero variants + AVIF fallback.
- [ ] **Video duration cap:** 60s free / 180s paid, enforced after Mux ingest; over-cap → `failed`.
- [ ] Media caps per tier enforced (6/1 free, 12/3 paid).
- [ ] `ProductChannel` config: buy_now (price), auction (enabled), trade (enabled).
- [ ] At least one channel required (buy_now price OR trade accepted OR auction enabled).
- [ ] Grouping (`food | livestock`) required.
- [ ] Size validation: value > 0, unit in enum, `other` requires note.
- [ ] Producer UI: product creation form (Layer 1 + expandable Layer 2), product edit, product detail (P4, P5, P6, P7 in `docs/ui.md`).
- [ ] Orphan cleanup job: delete MediaUpload rows not attached within 24h.
- [ ] All constraint use cases above pass.

**Spec sections:** §5.2, §5.8, §6.3, §6.4, `docs/ui.md` P4, P5, P6, P7
**Verification:** Upload 6 images + 1 video (accepted); 7th image (rejected); 60s video (accepted); 90s video on free tier (rejected); video on paid tier at 150s (accepted).

---

### T2.4 — Delivery defaults (producer-level)

**Use case:** UC-P-12
**Goal:** Producers can configure default delivery availability, ZIPs, and fee. Products inherit unless overridden.

**Acceptance criteria:**
- [ ] `ProducerDeliveryConfig` CRUD: `GET /api/producer/delivery-config`, `PATCH`.
- [ ] Default availability (boolean).
- [ ] Default ZIP list (tag input, 5-digit US ZIPs).
- [ ] Default fee (nullable; null = free).
- [ ] Producer settings UI (P18 in `docs/ui.md`).
- [ ] Changes apply immediately to products without overrides.

**Spec sections:** §5.11, §6.7, `docs/ui.md` P18
**Verification:** Set default ZIPs + fee; create a new product (inherits); override one product; change default (unoverridden product updates, overridden product doesn't).

---

### T2.5 — Member browse and product detail

**Use case:** UC-B-03, UC-B-04, UC-B-22, UC-B-28, UC-B-34, UC-SC-33
**Goal:** Members can browse products with grouping filter and sort, view product details with batch list, and set their ZIP for delivery eligibility.

**Acceptance criteria:**
- [ ] Browse page with grouping filter `[All] [Food] [Livestock]` (default Food on first visit; last selection remembered).
- [ ] Sort dropdown: Soonest pickup (default), Newest, Price low-high, Price high-low, Most ordered. Remembered per member.
- [ ] Search scoped to selected grouping; debounced.
- [ ] Product card: image, name, size, price, availability label, delivery label, producer **trust badge** (logo thumbnail when set — T2.6).
- [ ] Product detail page (M4, M5 in `docs/ui.md`): image carousel, video, description, city + ZIP (not full address), delivery availability based on member ZIP, batch list (up to 5 with "Show all N dates" toggle), "Notify me" for no-batch products, "About producer" with top 3 skills.
- [ ] ZIP field in member settings (M18); changing ZIP updates delivery eligibility immediately.
- [ ] Search works client-side (simple text match; server-side search deferred to v1.16).
- [ ] All constraint use cases above pass.

**Spec sections:** §5.11, §7.1, §7.2, §7.17, `docs/ui.md` M3, M4, M5, M18
**Verification:** Browse Food vs. Livestock; search "milk" in All vs. Food; set ZIP and see delivery labels change; expand batch list when >5 batches.

---

### T2.6 — Producer public profile (branding)

**Use case:** UC-P-24, UC-B-37
**Goal:** Producers have a public profile at `/producers/{slug}` with tagline, optional logo and profile video; logged-out visitors can view.

**Acceptance criteria:**
- [ ] `ProducerProfile` CRUD for owning producer; public `GET` by slug (no auth).
- [ ] Slug: unique, URL-safe; validated on save; optional redirect from previous slug.
- [ ] Tagline ≤200 chars.
- [ ] At most one logo (`producer_logo`) and one profile video (`producer_profile_video`) via R2/Mux; video duration caps match plan tier (same rules as T2.3).
- [ ] Producer settings UI (`docs/ui.md` P24) and public page (M24).
- [ ] Product detail and browse link producer name → profile; show logo/initials + trust badge on browse.
- [ ] No admin pre-approval; admin media removal still works.

**Spec sections:** §5.18, §6.13, `docs/ui.md` M24, P24
**Verification:** Logged-out user opens `/producers/{slug}`; upload logo + 90s video on free tier (video rejected); paid tier accepts; slug collision rejected.

---

## Phase 3: Batch refactor

### T3.1 — Batch entity, creation, and stock reservation

**Use case:** UC-P-05, UC-P-07, UC-SC-04, UC-SC-05, UC-SC-19, UC-SC-43, UC-SC-44, UC-SC-45, UC-SC-57, UC-SC-76, UC-SC-96, UC-SC-116, UC-SC-117
**Goal:** Batches are first-class. Producers can create single batches with mode, quantity, close-time patterns, and pickup windows. Stock reservation uses row-locking.

**Acceptance criteria:**
- [ ] `Batch` CRUD API: `POST /api/batches`, `GET`, `PATCH /{id}`, `DELETE /{id}` (delete per §5.3: zero orders, status `scheduled`/`open`/`cancelled`).
- [ ] `Batch.archived_at` nullable; archive is separate `POST /api/batches/{id}/archive` (see T3.4 / §5.3).
- [ ] Mode selection (batch / made_to_order). Mode immutable after open (422 if attempted).
- [ ] `production_quantity` required for `batch` mode; optional for `made_to_order`.
- [ ] `available_quantity` initialized correctly (production_quantity for batch; null or production_quantity for made_to_order).
- [ ] Close-time patterns: 24h before pickup (default), 12h before pickup, explicit.
- [ ] Pickup window snapshotted from location hours at creation; per-batch override supported ("arrange_directly" or specific window).
- [ ] Validation: `close_ts > open_ts > now`; `ready_ts < pickup_window_start`; `pickup_window_start > now`.
- [ ] `creation_event_id` set per batch.
- [ ] Stock reservation (row-locking) for order creation, queue promotion, and auction open.
- [ ] Concurrency test: two simultaneous orders for last slot — one succeeds, one fails cleanly.
- [ ] Producer UI: batch creation single (P9 in `docs/ui.md`).
- [ ] All constraint use cases above pass.

**Spec sections:** §5.3, §6.5, `docs/ui.md` P9
**Verification:** Create a `batch` mode batch with quantity 3; two concurrent orders for 3 each — one succeeds (3 reserved), one rejected (sold out); attempt mode change after open (blocked).

---

### T3.2 — Multi-batch creation

**Use case:** UC-P-06, UC-P-10, UC-SC-44
**Goal:** Producers can create a week's (or two weeks') worth of batches in one flow. Live preview validates each batch. Invalid batches are skipped with warnings.

**Acceptance criteria:**
- [ ] Multi-batch creation API: `POST /api/batches/multi` with date range, frequency (daily / weekdays / specific days), shared settings.
- [ ] All batches created share one `creation_event_id`.
- [ ] Per-batch validation (derived close in past, pickup in past); invalid batches skipped with warnings.
- [ ] Live preview in producer UI (P10 in `docs/ui.md`) updates as fields change; shows each batch validated.
- [ ] CTA shows valid count ("Create 6 batches").
- [ ] On success, navigate to batch group management (P12).
- [ ] Producer UI: batch group management (P12 in `docs/ui.md`) — list of batches in group; group actions **Cancel all**, **Delete all**, and **Archive all** (delete/archive all-or-nothing when every batch qualifies; same retention rules as P11 / UC-P-26).
- [ ] All constraint use cases above pass.

**Spec sections:** §6.5, `docs/ui.md` P10, P12
**Verification:** Create 7 daily batches for a week starting tomorrow; verify 7 batches created with shared creation_event_id; verify preview correctly skips invalid batches when start date is today.

---

### T3.3 — Batch lifecycle jobs (open, close, ready transitions)

**Use case:** UC-S-01, UC-S-02, UC-SC-109, UC-SC-118, UC-SC-120
**Goal:** Batches transition automatically from `scheduled` to `open` to `closed`. Producer manually marks `ready`. Jobs are idempotent.

**Acceptance criteria:**
- [ ] Batch open job (every minute): `scheduled → open` at `open_ts`. Fires keyword alerts for matching product names + product subscription notifications. Idempotent.
- [ ] Batch close job (every minute): `open → closed` at `close_ts`. Idempotent.
- [ ] Producer "mark ready" action: manual transition `open` or `closed → ready`. Sets `ready_actual_ts`. Notifies members with orders.
- [ ] Producer UI: batch management (P11 in `docs/ui.md`) with status, orders, "Mark ready" action.
- [ ] All constraint use cases above pass.

**Spec sections:** §5.3, §6.5, §14, `docs/ui.md` P11
**Verification:** Create a batch with `open_ts` 1 minute in the future; verify it opens after 1 minute; verify keyword alerts fire; mark ready and verify members notified.

---

### T3.4 — Batch pause, close early, cancel, and cascade

**Use case:** UC-P-08, UC-SC-20, UC-SC-115
**Goal:** Producers can pause, close early, or cancel batches. Cancellation cascades to orders, queue entries, and bids per §5.3.

**Acceptance criteria:**
- [ ] Pause: new orders blocked; existing orders unaffected; open bid cancelled (bids lost, bidders notified, stock released).
- [ ] Close early: new orders blocked; existing orders unaffected.
- [ ] Cancel: orders cancelled (ordered + ready), queue entries cancelled, bids cancelled, stock released, all affected members + producer notified.
- [ ] Producer UI: pause, close early, cancel actions on P11.
- [ ] Producer UI: delete and archive on P11 when eligible; redirect to product detail after success (UC-P-26).
- [ ] Archived batches hidden from producer batch lists and member buyable catalog (§5.3).
- [ ] Confirmation dialogs (per `docs/ui.md` §3.11) with consequence summaries.
- [ ] Constraint UC-SC-129, UC-SC-130 pass.
- [ ] All constraint use cases above pass.

**Spec sections:** §5.3, §6.5, `docs/ui.md` P11
**Verification:** Pause a batch with an open bid → bid cancelled, bidders notified; cancel a batch with orders and queue entries → all cascaded, notifications sent.

---

## Phase 4: Order model and checkout

### T4.1 — Order creation and checkout flow

**Use case:** UC-B-05, UC-SC-01, UC-SC-02, UC-SC-03, UC-SC-06, UC-SC-08, UC-SC-13, UC-SC-23, UC-SC-33, UC-SC-34, UC-SC-78, UC-SC-96
**Goal:** Members can buy products (pickup or delivery) with fulfillment, payment preference, and optional note. Order per (member, producer, batch).

**Acceptance criteria:**
- [ ] Order creation API: `POST /api/orders`. Scoped to one batch.
- [ ] Stock reserved with row-locking.
- [ ] Delivery fee = max of effective fees across items; shown next to delivery radio ("Delivery — $5.00" or "Delivery — Free").
- [ ] Delivery eligibility: member ZIP in effective list AND all items delivery-eligible.
- [ ] Payment preference: cash / trade / either. Trade requires note (422 if empty).
- [ ] Order confirmation page (M7 in `docs/ui.md`).
- [ ] Checkout UI (M6 in `docs/ui.md`).
- [ ] All constraint use cases above pass.

**Spec sections:** §5.2, §5.11, §7.3, `docs/ui.md` M6, M7
**Verification:** Buy a product with pickup and cash; buy with delivery and see correct fee; try delivery with ZIP not in radius (pickup only); try trade with empty note (error).

---

### T4.2 — Order detail (member view) with QR codes, handle, copy

**Use case:** UC-B-13, UC-B-14, UC-B-16, UC-B-17, UC-SC-79, UC-SC-110
**Goal:** Members see full order detail with pickup address (if pickup), QR codes + handles (with copy buttons), timeline, and cancellation.

**Acceptance criteria:**
- [ ] Order detail API: `GET /api/orders/{ref}` (member-scoped).
- [ ] Full pickup address shown (for pickup); delivery shows ZIP only.
- [ ] Copy address to clipboard (with toast).
- [ ] Producer phone tappable (`tel:` link).
- [ ] QR codes + handles with copy buttons; disclaimer text.
- [ ] Timeline of events.
- [ ] "Cancel order" action (only if `status = ordered` and batch not closed).
- [ ] Member UI: M9 in `docs/ui.md`.
- [ ] All constraint use cases above pass.

**Spec sections:** §5.9, §7.12, `docs/ui.md` M9
**Verification:** Open a pickup order → copy address works; open a delivery order → shows ZIP only; attempt cancel after batch close (blocked).

---

### T4.3 — Member activity dashboard

**Use case:** UC-B-12
**Goal:** Members see all orders, bids, and queue entries in tabs.

**Acceptance criteria:**
- [ ] Activity API: `GET /api/me/activity` returning orders, bids, queue entries.
- [ ] Member UI: M8 in `docs/ui.md` — tabs for Orders / Bids / Queue, active + past sections.
- [ ] Tap any row → relevant detail screen.
- [ ] Pull-to-refresh works.

**Spec sections:** §7.11, `docs/ui.md` M8
**Verification:** Member with orders, bids, and queue entries sees all three tabs populated; empty tabs show empty states.

---

### T4.4 — Producer order view and settled amount

**Use case:** UC-P-17, UC-P-18, UC-P-19, UC-P-20, UC-P-21, UC-SC-15, UC-SC-18, UC-SC-93
**Goal:** Producers see orders grouped by batch date, mark orders picked up (with settled amount), and cancel orders.

**Acceptance criteria:**
- [ ] Producer orders API: `GET /api/producer/orders` (grouped by batch pickup date).
- [ ] Order detail with buyer first name, phone, pickup address (or delivery ZIP), payment preference, note, timeline.
- [ ] "Mark picked up" dialog: "As confirmed" (default) / "Different amount" with numeric input.
- [ ] `settled_amount_cents` and `settled_notes` stored appropriately.
- [ ] `picked_up_source = producer` set.
- [ ] "Edit settled amount" available after pickup.
- [ ] Cancel order (if ordered and batch not closed).
- [ ] Producer UI: P13, P14 in `docs/ui.md`.
- [ ] All constraint use cases above pass.

**Spec sections:** §5.16, §6.10, §11.8, `docs/ui.md` P13, P14
**Verification:** Mark an order picked up with "As confirmed" → settled = null; with "Different amount $6.00" → settled = 600; edit settled amount after pickup works.

---

### T4.5 — Buyer receipt confirmation and auto-confirm

**Use case:** UC-B-15, UC-S-07, UC-SC-119
**Goal:** Buyers can confirm receipt independently. Orders auto-confirm after `order_auto_confirm_days` (7 days) if neither party acted.

**Acceptance criteria:**
- [ ] "Confirm receipt" button on order detail (when `status = ready` and not already confirmed).
- [ ] `POST /api/orders/{ref}/confirm-receipt` sets `picked_up_source = buyer`.
- [ ] Auto-confirm job: daily; finds ready orders past `order_auto_confirm_days` since `ready_actual_ts`; sets `picked_up_source = auto`; idempotent.
- [ ] All constraint use cases above pass.

**Spec sections:** §5.16, §7.12, §14
**Verification:** Buyer confirms → source = buyer; wait 7 days with no action → auto-confirm fires, source = auto; concurrent buyer + auto → only one order.

---

### T4.6 — Transaction trust (double-blind ratings and badges)

**Use case:** UC-B-39, UC-B-38, UC-P-25, UC-S-18
**Goal:** After `picked_up`, buyer and producer rate each other; feedback stays private; public trust badges only.

**Acceptance criteria:**
- [ ] `OrderTrustRating` API: submit rating (score 1–5 + optional feedback) for eligible orders only; one row per (order, rater).
- [ ] Double-blind until both submit or `trust_rating_window_days` elapses; then reveal to the two parties on order detail only.
- [ ] Mutual ratings weight 1.0; one-sided at window close weight 0.5 toward badge math (§5.19).
- [ ] `Person.trust_badge_tier` updated by daily job; badge shown on browse, M24, M25; no public scores or feedback text.
- [ ] Member profile `/members/{personId}` requires login; producer profile remains public.
- [ ] Trade orders use the same rating flow as buy_now.
- [ ] Tests for blind state, reveal, and badge weighting edge cases.
- [ ] Constraint cases UC-SC-121–UC-SC-128 pass.

**Spec sections:** §5.19, §7.22–§7.24, `docs/ui.md` M25, M26
**Verification:** Complete order → both rate → each sees other's feedback on order only; third member sees badges on browse but not feedback; one-sided rate at window end applies half weight.

---

## Phase 5: Bid system

### T5.1 — Bid lot creation and management

**Use case:** UC-P-14, UC-P-15, UC-P-16, UC-SC-28, UC-SC-29, UC-SC-30, UC-SC-31, UC-SC-58, UC-SC-59, UC-SC-61, UC-SC-98
**Goal:** Producers can create bid lots on `batch` mode batches, with quantity, reserve, end time, and confirm window. Stock reserved on open.

**Acceptance criteria:**
- [ ] `Auction` CRUD API: `POST /api/auctions`, `PATCH`, `DELETE` (cancel).
- [ ] Validate: `ends_ts + confirm_window_hours ≤ batch.close_ts`; batch.mode = batch; no existing open bid; quantity ≤ available; confirm window between min (1) and default (24).
- [ ] Stock reserved on bid open (row-locking); released on cancel.
- [ ] Producer UI: bid management (P21 in `docs/ui.md`) — create form, view bids, cancel with reason.
- [ ] All constraint use cases above pass.

**Spec sections:** §5.4, §6.9, `docs/ui.md` P21
**Verification:** Create a bid lot with quantity 3, reserve $20, ends 2 hours before batch close; verify stock reserved; attempt quantity > available (rejected); attempt ends_ts + confirm window > close_ts (rejected).

---

### T5.2 — Bidding (member) and rebid

**Use case:** UC-B-06, UC-B-07, UC-SC-25, UC-SC-26, UC-SC-27, UC-SC-41, UC-SC-42, UC-SC-60, UC-SC-99, UC-SC-109
**Goal:** Members can place bids, see "Outbid" state with inline rebid form, and confirm race condition handling.

**Acceptance criteria:**
- [ ] `POST /api/bids` with amount validation: ≥ current high + $1.00 (or ≥ reserve if first bid).
- [ ] Bids after `ends_ts` rejected at API (clock authority, not job).
- [ ] Producer cannot bid on own product (403).
- [ ] Member UI: bid detail (M11 in `docs/ui.md`) with inline rebid form when outbid.
- [ ] After bid placement: screen refreshes in place, toast "Bid placed," form hides if winning.
- [ ] Race condition: "Someone placed a higher bid. Current high is $X.XX. Try again."
- [ ] Minimum bid shown in UI ("Minimum bid: $X.XX").
- [ ] All constraint use cases above pass.

**Spec sections:** §5.4, §7.13, §11.5, `docs/ui.md` M11
**Verification:** Bid $15 on a lot with current high $10 → accepted; bid $11 → rejected (below min); bid after `ends_ts` → rejected; producer bidding on own → 403.

---

### T5.3 — Bid close, confirmation window, and expiry

**Use case:** UC-S-03, UC-S-04, UC-B-08, UC-SC-17, UC-SC-91, UC-SC-101
**Goal:** Bids close at `ends_ts`. Provisional winner confirms within `confirm_window_hours`. Expiry passes to next bidder.

**Acceptance criteria:**
- [ ] Bid close job (every minute): `open → closed` at `ends_ts`. Determines outcome: no bids → no winner (stock released); below reserve → no winner (stock released); ≥ reserve → provisional winner + SMS with confirmation link.
- [ ] Winner confirmation: within `confirm_window_hours` → `won`, order created with `sale_channel = auction`, stock committed.
- [ ] Expiry job (every 5 minutes): lapses unconfirmed winners; next-highest bidder notified; stock stays reserved.
- [ ] Member UI: bid detail shows confirmation action when provisional winner.
- [ ] All constraint use cases above pass.

**Spec sections:** §5.4, §7.5, §14, `docs/ui.md` M11
**Verification:** Close a bid with a valid high bid → provisional winner SMS; winner confirms → order created; expiry if not confirmed → next bidder notified.

---

### T5.4 — Bid coexistence with buy-now and trade

**Use case:** UC-SC-24, UC-SC-25
**Goal:** Buy-now and trade are unavailable when a bid has active bids.

**Acceptance criteria:**
- [ ] Order creation rejects `sale_channel = buy_now` or `trade` when batch has an active bid (409).
- [ ] Product detail (member view) shows buy-now and trade disabled with reason.
- [ ] After bid cancel/close without winner, buy-now and trade become available again.
- [ ] All constraint use cases above pass.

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
- [ ] `QueueEntry` CRUD API: `POST /api/queue`, `DELETE /{id}` (leave).
- [ ] Join: requires product; optional `target_date`. Rejected if member already has an active entry for the product (UC-SC-14). Rejected on uncapped `made_to_order` batch (UC-SC-32).
- [ ] Position assigned FIFO per product with row-locking (UC-SC-100).
- [ ] Queue promotion job (fires on batch open, via UC-S-01 extension):
  - Specific-date entries matching the batch's pickup date promote first (FIFO).
  - Then no-date entries promote FIFO.
  - Up to `production_quantity` promotions.
  - Skip entries whose requested quantity exceeds remaining stock (UC-SC-46).
  - Each promotion creates an order (`sale_channel = queue`), reserves stock, notifies member (transactional SMS).
- [ ] Queue expiry job (daily): specific-date entries with no matching batch after 30 days → `expired`; member notified (UC-SC-114).
- [ ] Member UI: join queue from product detail (sold-out state), queue detail (M10 in `docs/ui.md`), leave queue from My activity.
- [ ] All constraint use cases above pass.

**Spec sections:** §5.5, §7.9, §7.10, §14, `docs/ui.md` M10
**Verification:** Queue for a sold-out product; batch opens with 2 available → first 2 queue entries promoted; specific-date entry for a date that never opens → expires after 30 days.

---

### T6.2 — Product trade flow

**Use case:** UC-B-09
**Goal:** Members can place a product trade offer via a product's trade channel.

**Acceptance criteria:**
- [ ] Trade order creation: `sale_channel = trade`, `payment_preference = trade`, optional note.
- [ ] Blocked when batch has an active bid (UC-SC-24).
- [ ] Delivery eligibility checked (pickup if not eligible).
- [ ] Producer notified by SMS.

**Spec sections:** §7.6, §11.4
**Verification:** Place a trade offer on a trade-enabled product; verify order created with `sale_channel = trade`; verify blocked when bid is active.

---

### T6.3 — Multi-skill trade flow

**Use case:** UC-B-28, UC-B-29, UC-P-13, UC-SC-35, UC-SC-36, UC-SC-72, UC-SC-88
**Goal:** Producers manage skills-wanted entries. Members browse and offer to trade referencing one or more entries from the same producer.

**Acceptance criteria:**
- [ ] `SkillWanted` CRUD API: `POST /api/skills-wanted`, `PATCH /{id}`, `DELETE /{id}` (soft-delete).
- [ ] Skill required; description ≤ 300 chars.
- [ ] Adding a new entry triggers keyword alerts for matching members.
- [ ] Producer UI: skills wanted management (P20 in `docs/ui.md`).
- [ ] Member skills browse (M12 in `docs/ui.md`): all active entries across producers, grouped by producer, multi-select within same producer.
- [ ] "See all" from product page opens M12 filtered to that producer.
- [ ] Offer trade flow (M14): selected skills, required note, fulfillment choice, optional product dropdown. Order created with `OrderSkillWanted` rows (same producer).
- [ ] Reject trade with no `OrderSkillWanted` rows (UC-SC-35).
- [ ] Reject multi-skill trade spanning multiple producers (UC-SC-36).
- [ ] Producer notified by SMS listing all skills.
- [ ] All constraint use cases above pass.

**Spec sections:** §5.13, §7.7, §7.8, `docs/ui.md` M12, M14, P20
**Verification:** Producer adds 2 skills; member selects both → offer trade with both skills; verify order has 2 `OrderSkillWanted` rows; try selecting skills from 2 producers → rejected.

---

## Phase 7: SMS notifications

### T7.1 — SMS infrastructure and notification taxonomy

**Use case:** UC-S-11, UC-SC-102, UC-SC-103
**Goal:** Twilio is integrated. Transactional vs. marketing taxonomy is enforced. Rate limits and digest behavior work.

**Acceptance criteria:**
- [ ] Twilio SDK integrated; `SmsMessage` logged for every send (with provider_sid, direction, status).
- [ ] Outbound SMS service with template rendering.
- [ ] Taxonomy: transactional (no rate limit) vs. marketing (10/day cap; 5/day keyword sub-limit).
- [ ] Digest: when over limit, one SMS lists count + first 3 items + link.
- [ ] Quiet hours respected (default 9pm–8am per member timezone).
- [ ] `STOP` / `HELP` / `START` compliance keywords handled: `STOP` opts out of marketing (transactional still sent); `HELP` returns contact info + app link; `START` re-subscribes.
- [ ] A2P 10DLC registration completed (or mock in dev).
- [ ] All constraint use cases above pass.

**Spec sections:** §8.1, §8.3, §8.4, §13
**Verification:** Send a marketing SMS beyond 10/day → digest fires; transactional SMS fires beyond 10; `STOP` blocks marketing but not transactional; quiet hours respected.

---

### T7.2 — SMS templates for all triggers

**Use case:** All SMS-related use cases
**Goal:** All 24 SMS templates from §8.2 are implemented and fire on the correct triggers.

**Acceptance criteria:**
- [ ] All templates from §8.2 implemented with correct variable substitution.
- [ ] Triggers wired: order created, trade offer, queue join, queue promoted, batch ready (pickup), batch ready (delivery), pickup reminder, new high bid, bid closed (winner/next bidder/no winner), bid cancelled, buy-now closed bid, new product/batch/skills keyword matches, new batch of subscribed product, keyword digest, plan expiring, plan expired, batch cancelled, producer approved, producer denied.
- [ ] SMS copy uses "Bid" (user-facing) not "Auction."
- [ ] Links resolve to correct deep link targets.
- [ ] SMS in All mode includes grouping label ("New in Livestock: ...").

**Spec sections:** §8.2
**Verification:** Trigger each of the 24 templates; verify copy, variables, and links are correct.

---

### T7.3 — Keyword alerts and product subscriptions

**Use case:** UC-B-19, UC-B-20, UC-B-21, UC-B-22, UC-B-23, UC-S-08, UC-S-09, UC-S-17, UC-SC-11, UC-SC-69, UC-SC-102, UC-SC-103
**Goal:** Members can create keyword alerts and subscribe to products. Notifications fire on product creation, batch open, and skills-wanted creation.

**Acceptance criteria:**
- [ ] `KeywordAlert` CRUD: `POST /api/settings/keywords`, `PATCH /{id}` (pause), `DELETE /{id}`. Max 20.
- [ ] `ProductSubscription` CRUD: `POST /api/settings/subscriptions`, `DELETE /{id}`.
- [ ] Keyword alerts fire on: product creation (new active product with keyword in name), batch open (any new open batch for a product with keyword in name), skills-wanted creation (producer-created only, keyword in skill).
- [ ] Grouping-agnostic; SMS includes grouping label.
- [ ] Rate limits: 5/day keyword sub-limit; 10/day marketing cap; digest beyond.
- [ ] Product subscriptions fire on every new batch of that product (counts toward 10/day).
- [ ] Daily reset job for keyword alert counters.
- [ ] Member UI: keyword alerts (M20 in `docs/ui.md`), product subscription from product detail (M5 "Notify me"), SMS preferences (M19).
- [ ] All constraint use cases above pass.

**Spec sections:** §5.6, §7.15, §8.2, §14, `docs/ui.md` M19, M20
**Verification:** Add keyword "milk"; producer creates milk product → keyword alert fires; producer opens new milk batch → keyword alert fires; subscribe to product → fires on new batch; exceed 10 marketing SMS → digest.

---

### T7.4 — Pickup reminders and OTP rate limits

**Use case:** UC-S-10, UC-SC-106, UC-SC-107
**Goal:** Pickup reminders fire on the morning of pickup window. OTP rate limits are enforced.

**Acceptance criteria:**
- [ ] Pickup reminder job (daily at 8am per batch timezone): finds batches where `ready_actual_ts` is set and `pickup_window_start` is today; sends reminder SMS to members with orders in `ready` status. No reminder for cancelled batches.
- [ ] OTP rate limits: 5 sends/hour/phone; 10 verification attempts/code; uniform error responses (don't reveal registration status).
- [ ] All constraint use cases above pass.

**Spec sections:** §5.16, §8.2, §14
**Verification:** Simulate a ready batch with pickup window today → reminders fire; request 6 OTPs in one hour → 6th rejected; wrong OTP 11 times → lockout.

---

## Phase 8: Admin

### T8.1 — Admin authentication and Triage

**Use case:** UC-A-01, UC-A-02, UC-A-19
**Goal:** Admin signs in via separate auth route. Triage aggregates open items and signals.

**Acceptance criteria:**
- [ ] `/admin/signin` route with admin guard; non-admin → 403; no admin → seed script provides first admin (per T1.1).
- [ ] Triage page (A2 in `docs/ui.md`): open items (producer requests, disputes, past-due producers, trials ending in 7 days) + signals (bid collusion flags, queue cancel flags, job failures, SMS delivery alerts). **No flagged product-review queue** (transaction trust per §5.19).
- [ ] Each item links to the relevant management screen.
- [ ] Admin UI: A2 in `docs/ui.md`.

**Spec sections:** §9.16, §10, `docs/ui.md` A1, A2
**Verification:** Sign in as admin → Triage loads; sign in as member → 403; create a producer request → appears in Triage.

---

### T8.2 — Producer approval with denial notification and transparency

**Use case:** UC-A-03, UC-B-24, UC-B-35, UC-B-36, UC-A-18
**Goal:** Admin approves or denies producer applications with reason. Applicant notified. Transparency panel shows approval metrics.

**Acceptance criteria:**
- [ ] Producer request flow: member submits (UC-B-24); admin approves/denies with required reason; `AdminAction` logged.
- [ ] Approval: producer role granted; welcome email.
- [ ] Denial: email with reason and appeal path (founder contact via email or feedback board).
- [ ] Denials cannot be reopened by applicant (appeal is via founder).
- [ ] Transparency panel (A21 in `docs/ui.md`): last 90 days, application count, approval rate (approved / (approved + denied)), median time-to-decision, approved/denied/pending counts. Visible to all visitors.
- [ ] All constraint use cases above pass.

**Spec sections:** §6.1, §9.1, §9.15, §7.20, §7.21, `docs/ui.md` A21
**Verification:** Submit producer request; approve → producer role granted, email sent; submit another; deny with reason → email sent with reason; transparency panel shows correct counts.

---

### T8.3 — User management (remove, promote, demote, founder transfer)

**Use case:** UC-A-04, UC-A-05, UC-A-06, UC-SC-47, UC-SC-48, UC-SC-49, UC-SC-84, UC-SC-85, UC-SC-86, UC-SC-87
**Goal:** Admin manages users: remove members/producers with cascade, promote/demote admins, transfer founder role.

**Acceptance criteria:**
- [ ] Users list (A3 in `docs/ui.md`) and user detail (A4 in `docs/ui.md`).
- [ ] Remove member: cascade per §9.2 (orders cancelled, queue entries cancelled, bids lost, keyword alerts deleted, product subscriptions deleted, QRs soft-deleted, feedback anonymized).
- [ ] Remove producer: cascade per §9.2 (batches cancelled, bids cancelled, products paused, etc.).
- [x] **Revoke producer** (§9.2.1, UC-A-21): user detail action + `POST /api/admin/users/[id]/revoke-producer`; producer cascade only; member retained; email notice. Shipped on branch `cursor/admin-revoke-producer` (follow-up to Grant producer).
- [ ] Promote/demote admin with reason. Last admin cannot be demoted. Founder cannot be demoted.
- [ ] Founder transfer: select target admin, reason, second confirmation, emails.
- [ ] All constraint use cases above pass.

**Spec sections:** §9.2, §9.3, §9.3.1, §10, `docs/ui.md` A3, A4, A22
**Verification:** Remove a member with active orders → all cancelled; attempt demote last admin → blocked; attempt demote founder → blocked; transfer founder → both emailed.

---

### T8.4 — Batch, order, bid, and media management (admin override)

**Use case:** UC-A-07, UC-A-08, UC-A-09, UC-A-10, UC-A-11, UC-A-20, UC-SC-20, UC-SC-115
**Goal:** Admin can view all orders/batches/bids/queues and cancel batches, remove product media, remove QR codes, void fraudulent trust ratings.

**Acceptance criteria:**
- [ ] Admin "All orders", "All batches", "All bids", "All queues", "Keyword alerts" views — read-only.
- [ ] Full producer pickup addresses visible; buyer ZIP on delivery orders.
- [ ] Cancel batch with reason → cascade per §5.3; members + producer notified.
- [ ] Remove product media with reason.
- [ ] Remove payment QR with reason.
- [ ] Void trust ratings on order (UC-A-20): reason required; sets `voided_ts`; excluded from badge job; `AdminAction` logged.
- [ ] Admin log (A19 in `docs/ui.md`) records all actions.
- [ ] All constraint use cases above pass.

**Spec sections:** §9.4, §9.5, §9.6, §9.7, §9.8, `docs/ui.md` A5, A6, A7, A8, A9, A19
**Verification:** Cancel a batch from admin view → orders cancelled, notifications sent; remove media → product updated; verify all actions in audit log.

---

### T8.5 — Disputes and feedback management

**Use case:** UC-A-15, UC-A-16, UC-SC-21, UC-SC-22, UC-SC-39
**Goal:** Admin manages disputes (investigating, resolve, dismiss, mark no-show, cancel order) and feedback (status changes, admin note).

**Acceptance criteria:**
- [ ] Disputes list and detail (A11, A12 in `docs/ui.md`).
- [ ] Actions: set investigating, resolve (with resolution note), dismiss (with reason), mark no-show, cancel order. All require reason.
- [ ] Resolved disputes cannot be reopened (UC-SC-21).
- [ ] Feedback management (A13 in `docs/ui.md`): status changes with reason, admin note edits.
- [ ] Feedback cannot be deleted; only marked `declined`.
- [ ] All constraint use cases above pass.

**Spec sections:** §9.12, §9.13, `docs/ui.md` A11, A12, A13
**Verification:** Open a dispute → resolve with note; attempt reopen (blocked); change feedback status → admin log updated.

---

### T8.6 — Producer plans and SystemConfig

**Use case:** UC-A-12, UC-A-13, UC-P-23, UC-S-15, UC-SC-82
**Goal:** Admin manages producer plans. Founder edits SystemConfig. Plan expiry notification fires.

**Acceptance criteria:**
- [ ] Subscriptions/plans view (A14 in `docs/ui.md`): list all producers with plan status, filter by past-due.
- [ ] Actions: set paid-through date, set tier to paid, set tier to free. All require reason; `AdminAction` logged; SMS to producer.
- [ ] Plan expiry check job (daily at midnight): recompute effective tier; send "plan expired" and "plan expiring soon" (T-14) SMS.
- [ ] SystemConfig editor (A20 in `docs/ui.md`, founder only): all fields from §17. Changes apply immediately (media caps to new uploads only). `AdminAction` logged.
- [ ] Non-founder → 403 (UC-SC-82).
- [ ] Producer UI: My plan (P19 in `docs/ui.md`) read-only.
- [ ] All constraint use cases above pass.

**Spec sections:** §5.12, §9.9, §9.10, §17, `docs/ui.md` A14, A20, P19
**Verification:** Set a producer's paid_through_ts to past → effective tier reverts to free, existing media preserved; founder edits SystemConfig → changes apply; non-founder → 403.

---

### T8.7 — Bid collusion and queue cancel flags

**Use case:** UC-A-19, UC-S-16
**Goal:** Daily job computes flags. Triage surfaces them for admin investigation.

**Acceptance criteria:**
- [ ] Bid collusion job (daily): find bidder-producer pairs where bidder won ≥3 bids from same producer with ≥2 resulting orders cancelled or never picked up (`bid_collusion_threshold_wins`=3, `bid_collusion_threshold_cancellations`=2). Create flag.
- [ ] Queue cancel job (daily): find members who joined/cancelled same product's queue ≥3 times in 30 days (`queue_cancel_flag_threshold`=3, `queue_cancel_flag_window_days`=30). Create flag.
- [ ] Flags appear in Triage Signals card.
- [ ] Admin can view flags, investigate (linked bids/orders), dismiss.
- [ ] No public metric; no automated enforcement.
- [ ] All constraint use cases above pass.

**Spec sections:** §5.16, §9.16, §14
**Verification:** Simulate a bidder who wins 3 bids from same producer with 2 cancelled orders → flag appears; simulate queue cancel 3 times → flag appears.

---

## Phase 9: Feedback, Support, Skills, Anti-gaming

### T9.1 — Feedback board

**Use case:** UC-B-30, UC-B-31, UC-B-32, UC-B-33, UC-SC-10, UC-SC-37, UC-SC-38, UC-SC-39, UC-SC-70, UC-SC-71, UC-SC-75, UC-SC-108
**Goal:** Members submit, upvote, and edit/delete feedback within 24h. Rate limit 20 votes/day. Admin manages status.

**Acceptance criteria:**
- [ ] `Feedback` CRUD: `POST /api/feedback`, `PATCH /{id}`, `DELETE /{id}` (only within 24h and status `open`).
- [ ] `FeedbackVote` API: `POST /api/feedback/{id}/vote` (upvote), `DELETE` (remove vote).
- [ ] One vote per member per item (unique constraint).
- [ ] Up-only, anonymous.
- [ ] Vote rate limit: 20/day (429 beyond).
- [ ] Declined items: votes disabled.
- [ ] Submit form (M16 in `docs/ui.md`) includes note: "This is for platform improvements. To reach a specific producer, contact them directly."
- [ ] Member UI: feedback board (M15 in `docs/ui.md`), submit (M16).
- [ ] Admin: feedback management (A13 in `docs/ui.md`).
- [ ] All constraint use cases above pass.

**Spec sections:** §5.14, §7.18, §7.19, `docs/ui.md` M15, M16, A13
**Verification:** Submit feedback → appears at top; upvote → score increments; upvote 21 times → 21st blocked; edit after 24h → blocked; admin marks declined → votes disabled.

---

### T9.2 — Support the community modal

**Use case:** UC-B-27
**Goal:** Public modal shows founder's QR codes + handles and funding goal.

**Acceptance criteria:**
- [ ] Support modal (M22 in `docs/ui.md`) accessible from Home banner (logged in or not).
- [ ] Shows founder QR codes + handles (with copy buttons) + disclaimer.
- [ ] Funding goal shown if `support_funding_enabled` = true: "Goal: $X for [period label]. Raised so far: $Y." Progress bar if target > 0.
- [ ] Founder updates raised-so-far via SystemConfig (A20).
- [ ] Modal hidden if `support_modal_enabled` = false.
- [ ] All constraint use cases above pass.

**Spec sections:** §5.9, §7.11, `docs/ui.md` M22
**Verification:** Enable funding, set target $600, raised $340 → progress bar shows 56.7%; disable funding → no goal shown; founder has no QRs → "contact founder" message.

---

### T9.3 — Payment QR codes with handles

**Use case:** UC-B-25, UC-B-26, UC-SC-12, UC-SC-68, UC-SC-73, UC-SC-74, UC-SC-104
**Goal:** Members and producers upload QR codes with optional handles. QR + handle shown on order detail and Support modal (not product pages).

**Acceptance criteria:**
- [ ] `PaymentQR` CRUD: `POST /api/settings/qr`, `DELETE /{id}` (soft-delete).
- [ ] Upload via MediaUpload (`kind = qr`): client resize, signed URL, Sharp variants, max 2 MB processed.
- [ ] Optional `handle` (≤100 chars); optional label and note.
- [ ] Max 10 QRs per person (409 beyond).
- [ ] Display: order detail (M9) and Support modal (M22) show QR + handle + copy button. Product page shows platform labels only (no QR, no handle).
- [ ] Disclaimer everywhere QRs are shown.
- [ ] Member UI: payment QR codes settings (M21 in `docs/ui.md`).
- [ ] All constraint use cases above pass.

**Spec sections:** §5.9, §7.16, `docs/ui.md` M21
**Verification:** Upload a Venmo QR with handle @rosasfarm → appears on order detail; attempt upload 11th QR → blocked; verify product page shows "Accepts: Venmo" only.

---

### T9.4 — Anti-gaming: buyer receipt, feedback rate limit, OTP limits

**Use case:** UC-B-15 (already in T4.5), UC-SC-106, UC-SC-107, UC-SC-108
**Goal:** Verified in this phase: feedback vote rate limit, OTP rate limits, buyer receipt confirmation all work end-to-end.

**Acceptance criteria:**
- [ ] Feedback vote rate limit (20/day) — implemented in T9.1; verify end-to-end.
- [ ] OTP rate limits (5/hour/phone, 10 attempts/code) — implemented in T7.4; verify end-to-end.
- [ ] Buyer receipt confirmation (T4.5) — verify from member UI.
- [ ] All constraint use cases above pass.

**Spec sections:** §5.16
**Verification:** End-to-end test each anti-gaming mechanism.

---

## Phase 10: Polish and launch

### T10.1 — Mobile performance and accessibility

**Goal:** Lighthouse mobile ≥85; WCAG 2.1 AA baseline.

**Acceptance criteria:**
- [ ] Lighthouse mobile score ≥85 on Home, Browse, Product detail, Order detail, My activity.
- [ ] LCP <2.5s on 3G for all above.
- [ ] Touch targets ≥44×44px everywhere.
- [ ] Focus states on all interactive elements.
- [ ] Color contrast meets WCAG AA (4.5:1 for body text).
- [ ] Screen reader labels on icon-only buttons.
- [ ] Modals trap focus; escape closes.
- [ ] All forms have associated labels.
- [ ] No layout shift on initial load.

**Verification:** Lighthouse CI runs in the pipeline; manual screen reader test on 3 key flows.

---

### T10.2 — PWA and offline shell

**Goal:** App installable; basic offline shell works.

**Acceptance criteria:**
- [ ] `manifest.json` with app name, icons, theme color, start URL.
- [ ] Service worker caches the shell and static assets.
- [ ] Add-to-home-screen works on iOS Safari and Android Chrome.
- [ ] Offline shell shows "You're offline" message with retry.
- [ ] No sensitive data cached in service worker.

**Verification:** Install on phone; disable network; verify shell loads with offline message.

---

### T10.3 — Security hardening

**Goal:** All security constraints pass in production.

**Acceptance criteria:**
- [ ] HTTPS only; HSTS header set.
- [ ] CSP header configured (no inline scripts except with nonce).
- [ ] No sensitive data in `localStorage`.
- [ ] Cookie flags: `Secure`, `HttpOnly`, `SameSite=Lax`.
- [ ] All OTP flows rate-limited (T7.4).
- [ ] All IDOR constraints pass (UC-SC-79 through UC-SC-95).
- [ ] Admin log immutable (no delete/update route exists).
- [ ] Signed URLs for R2 assets (not public buckets).
- [ ] No secrets in client bundle.

**Verification:** Security audit with OWASP ZAP; manual IDOR test on 5 resources.

---

### T10.4 — Seed data and demo

**Goal:** A seeded demo environment for launch preview.

**Acceptance criteria:**
- [ ] Seed script creates: 1 founder/admin, 1 producer with 3 products across both groupings, 1 member, 1 batch per product, 1 open bid, 1 skills-wanted entry, 1 feedback item.
- [ ] Demo data can be reset with one command.
- [ ] Demo can be deployed to a staging environment.

**Verification:** Run seed on empty DB; verify all data present; reset and re-seed.

---

### T10.5 — Production launch checklist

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
- [ ] Runbook documented: how to restore DB, rotate secrets, promote/demote admin, transfer founder.
- [ ] All T10.1–T10.4 items pass on production.

**Verification:** Full end-to-end smoke test on production: sign up as member, order from producer, receive SMS, mark picked up, leave feedback.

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
| 9: Feedback, Support, Skills, Anti-gaming | T9.1–T9.4 | 1 wk |
| 10: Polish and launch | T10.1–T10.5 | 1 wk |
| **Total** | **45 tasks** | **~14.5 weeks** |

The estimate has grown from earlier (9–12 weeks) due to the accumulated anti-gaming, admin, and settlement features. If time-to-launch is critical, tasks can be re-prioritized — see the note below.

## Re-prioritization note

If launch timeline is tight, the following tasks can be deferred to v1.15.1 without breaking the core loop:

- **T8.7 (bid collusion + queue cancel flags)** — admin can investigate manually without flags.
- **T9.2 (Support modal)** — the founder can accept donations offline via SMS instructions.
- **T9.4 (anti-gaming)** — feedback rate limit and OTP limits are nice-to-have for launch; buyer receipt confirmation (in T4.5) should stay.

Removing those three saves ~1 week. The core producer → member → pickup flow still works.

---

**End of `docs/tasks.md` v1.16.**

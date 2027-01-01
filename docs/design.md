# Design Brief — Community Food Cooperative

**Version:** 1.17
**Status:** Approved for build
**Last updated:** 2026-12-31
**This file is the source of truth for system behavior. Do not modify without approval.**

**Changes in v1.17 (approved 2026-12-29):**
- **Food fulfillment UX (food products only):** member- and producer-facing terms **Ready now** (maps to `Batch.mode = batch`, on-hand pool semantics) and **Made for pickup** (maps to `made_to_order` offering → materialized slices). New nullable `Product.food_fulfillment_kind` (`ready_now | made_for_pickup`; null for livestock and legacy food). **Strict** one primary style per food SKU while the other has non-terminal batches. Smallest path: no new reservation primitives; `Batch.mode` enum unchanged. Food: hide bid/auction UI; **no** API reject on `grouping = food` in v1 (livestock bids unchanged). Ready-now P9 preset: one row, `open_ts` ≈ now, pickup = next location open day, qty = `default_batch_quantity`. Roving pool paths remain **Advanced**. Pre-prod data: reseed, not legacy migration.
- **Vendor cart (Model A):** per-producer shopping cart (`Cart` / `CartLine`) with **homogeneous grouping** (`food` **or** `livestock` only). Checkout creates **`VendorCheckoutGroup`** then **1..N `Order`** rows (one per distinct `batch_id`). Nullable `Order.checkout_group_id`, `allocated_discount_cents`. **All-or-nothing** commit; validate at checkout + revalidate at commit; no soft stock holds. **Trade-only** cart separate from buy-now (no mixed checkout). **Food** delivery fee **once per checkout group** (F2); **livestock** per order (F1). **Producer threshold discounts** (subtotal ≥ N) — informational offline settlement; group snapshot + proportional allocation. **Bundled SMS** when `order_count > 1`. Bids/queue not in cart.
- **Sequencing:** implement food fulfillment before vendor cart M5 add-to-cart (VC-2).
- **Ready now, member-chosen handoff date (Case 3, approved 2026-12-31 — Option B):** extend `ready_now` / `batch` with **`BatchCapacityPool.member_picks_handoff_date`**; member picks pickup local date at checkout (M6); per-date **`batch`** rows materialized at commit. No third `FoodFulfillmentKind`. Optional `max_units_per_pickup_day` on pool (fairness throttle only; global pool defines sold-out). See §5.3, §5.20, §5.22.

**Changes in v1.16 (approved 2026-11-19):**
- **Producer public profile:** unique URL slug (`/producers/{slug}`), tagline, optional **one logo image** and **one profile video** (video duration caps match producer plan tiers). Visible to **logged-out visitors**. No admin pre-approval before publish; admin may remove media per existing media rules.
- **Transaction trust:** after `Order.status = picked_up`, buyer and producer each may rate the other (**double-blind** until both submit or the rating window closes). **Written feedback is private** (revealed only to the counterparty after reveal, never on profiles). **Public trust badge** on producer and member (no numeric scores or review text). One-sided ratings at window close count at **half weight** toward badge math; mutual ratings count at **full weight**. Same flow for all sale channels including trade.
- **Member profile:** `/members/{personId}` with **opaque id**; **logged-in members only**. Trust badge visible on profile and browse.
- **Replaces** the earlier v1.16 roadmap item for public product reviews (§5.19).
- **Order `picked_up` clarifies delivery:** there is no separate `delivered` status; `picked_up` means handoff complete for pickup **and** delivery (§5.7). All `sale_channel` values use `ordered → ready → picked_up`.
- **Doc consistency (2026-11-20):** amends v1.16 approved **2026-11-19** — triage/admin trust moderation (no product reviews), badge tier defaults (§5.19, §17), trust SMS template, admin void ratings (§9.14).
- **Sponsor producers directory (2026-12-17):** `ProducerPlan.sponsor_through_ts`, member route `/sponsors`, admin sponsor-through on A14. Does not include browse/home sponsored product placement (still §19 deferred).
- **MTO offering + member pickup date (2026-12-19):** `made_to_order` uses an **offering** batch (lead time, listing window, no pickup date at create) and **materialized pickup slices** per member-chosen local date; optional `max_units_per_pickup_day` and `max_pickup_days_ahead` on offering (horizon default from `SystemConfig.mto_max_pickup_days_ahead`, default **60**). See §5.3 (MTO), §5.20, §6.5, §7.2–7.3.
- **Shared batch-group capacity / roving pickup (CMC-169, 2026-12-21):** optional **capacity groups** let a producer share one listing pool across multiple batch rows (`batch` mode) or one per-local-day throughput cap across multiple MTO **offerings** at different locations, keyed by `creation_event_id` via **`BatchCapacityPool`**. Legacy P10 (one location, date range) keeps per-row `available_quantity`. No checkout location picker; members still buy a concrete row. See §5.3 (capacity groups), §6.5, §7.2–7.3.

**Changes in v1.15:**
- **Batch refactor:** `Batch` is now a first-class entity. Orders, bids, queue entries, and pickup logic reference batches. `ProductCapacity` and `Product.lead_time_days` are dropped. `Product.batch_size` becomes `Product.default_batch_quantity`.
- **Batch modes:** `batch` (capped production run) and `made_to_order` (accepted continuously with optional cap).
- **Multi-batch creation:** producers can create a week's (or two weeks') worth of batches in one flow; batches share a `creation_event_id`.
- **Hybrid pickup model:** recurring pickup hours per `PickupLocation`, snapshotted per batch at creation, with per-batch override.
- **Lot bidding (internal name `Auction`):** bids are for the whole lot; one winner per lot; user-facing term is "Bid."
- **Bid visibility and rebidding:** inline rebid form on bid detail when outbid; minimum bid increment is $1.00.
- **Order model:** one order per (member, producer, batch).
- **Product grouping:** `food | livestock`. Grouping filter on browse and search.
- **Livestock delivery allowed** (pickup defaulted).
- **Settled amount:** `Order.settled_amount_cents` recorded by producer at pickup for accurate revenue records.
- **Payment handles:** `PaymentQR.handle` shown on order detail and Support modal.
- **Anti-gaming mitigations:** feedback vote rate limit, queue-cancel flags in Triage, buyer confirmation of receipt with auto-confirm, OTP rate limits.
- **Keyword alerts** fire on batch opening and skills-wanted creation (not on product publish).
- **`ProductSubscription`** ("notify me" on a specific product) distinct from `KeywordAlert`.
- **Withdrawal** of in-app notification screen (SMS-only).
- **Product reviews** do not exist; **transaction trust badges** (§5.19) replace public star reviews.

**Changes carried from v1.14:**
- Membership is free; producer plans are the primary paid feature.
- Delivery: ZIP-only eligibility; no address storage.
- Multi-skill trade orders (`OrderSkillWanted`).
- Founder role (protected, transferable).
- Feedback board (up-only, anonymous) and private problem reports (bugs/broken behavior).
- Support modal with funding goal.
- No two-admin rule; vendor council planned for v1.1.

---

## 1. What this is

A small, local marketplace for a specific geographic community — a neighborhood, village, or county — where producers list perishable, batch-made goods (raw milk, butter, eggs, bread, produce) and livestock, and neighbors buy, bid, trade, or queue for them. Producers can also **list skills or services they need**, so members with matching skillsets can offer to trade their labor or expertise for goods. The platform handles **discovery, queueing, bidding, keyword alerts, trade facilitation, pickup and delivery logistics, feedback collection, and coordination by SMS**. Payment and trade happen **offline, between people**.

It is not a marketplace for vendors to scale a business. It is a tool for a community to feed itself and help each other.

## 2. Who uses it

- **Member** — a neighbor. Can browse, buy now, bid, join queues, trade, set keyword alerts, upload payment QR codes, offer skills in trade, set a ZIP for delivery eligibility, and submit/vote on feedback. **Membership is free.**
- **Producer** — a member who lists products and batches. May have multiple pickup locations, offer delivery within a postal-code radius, list skills or services they need, and be on the free or paid plan. **Producer plans are the primary paid feature.**
- **Admin** — a member who manages producer applications, users, batches, orders, bids, moderation, disputes, feedback, plans, media, QR codes, keyword alerts, skills wanted, audit log, and system config (founder only). Every admin action is logged.
- **Founder** — the person who created the community. Has all admin powers, cannot be demoted, cannot remove their own account. Transferable by the founder, with reason, logged. Only the founder edits `SystemConfig`.

**Roles are additive.** A person can be a member, a producer, an admin, and the founder at the same time.

## 3. Core features (v1.15)

1. **Products with two groupings** — `food` and `livestock`. A product may have buy-now, bid (lot auction), and/or trade channels.
2. **Batches as first-class** — each product has batches. Batch modes: `batch` (capped run) and `made_to_order` (continuous with optional cap).
3. **Multi-batch creation** — producers can create a week's (or two weeks') worth of batches in one flow.
4. **Hybrid pickup** — recurring pickup hours per location, snapshotted per batch; per-batch override; "arrange directly" supported.
5. **Media** — up to 6 photos and 1 video (60s) on free plan; 12 photos, 3 videos (180s) on paid plan.
6. **Bids (internal `Auction`)** — lot-based, quantity ≥ 1, reserve optional, 24h confirmation window (configurable), minimum bid increment $1.00.
7. **Trade** — product-level trades and multi-skill trades via `OrderSkillWanted`.
8. **Queue** — FIFO per product; entries can target a specific date or "next available"; roll over between batches; 30-day expiry for specific-date entries.
9. **Keyword alerts and product subscriptions** — grouped by transactional vs. marketing, with rate limits and digest.
10. **Offline payment** — cash, trade, or QR codes. No payment processing.
11. **Delivery** — ZIP-only eligibility; producer-level default ZIPs and fee with per-product override; full address exchanged offline.
12. **SMS notifications** — outbound only, template-driven.
13. **Admin tools** — producer approval, user management, batch and order management, moderation, disputes, feedback, plans, media removal, QR removal, keyword alert and skills demand views, audit log, `SystemConfig` (founder only), founder transfer, transparency panel.
14. **Feedback board** — up-only, anonymous, 24h edit window, members-only (platform improvements and feature requests only).
15. **Problem reports** — private bug/broken-behavior channel from Settings; not on the Feedback board; admin sees submitter for follow-up; no SMS.
16. **Support the community** — public modal with funding goal and founder's QR codes.
17. **Settled amount** — recorded by producer at pickup for accurate revenue records.
18. **Producer plans** — free tier and paid tier; admin-managed offline.
19. **Sponsor producers directory** — logged-in members browse producers with current sponsor visibility on `/sponsors`; links to public producer profiles; labeled **Sponsored** (distinct from trust badges and organic browse).
20. **Anti-gaming mitigations** — feedback vote rate limits, queue-cancel flags, buyer receipt confirmation with auto-confirm, OTP rate limits, bid collusion flags.

## 4. What this is not (v1.15)

- No online payments, Stripe, or payment processing.
- No commission on offline transactions.
- No membership fee (free).
- No multi-store (a producer has one catalog).
- No SMS command interface (SMS is notifications only).
- No metrics, analytics, or CSV exports.
- No AI features.
- No public star reviews or review wall (transaction trust uses badges only — §5.19).
- No waitlist re-confirmation or reminder cadences.
- No anti-snipe bid extension.
- No outbid SMS notifications.
- No keyword matching on product description (name only).
- No media moderation pre-publication.
- No QR code verification.
- No two-admin rule.
- No automated account recovery.
- No report/flag button (feedback board serves this role).
- No donation receipts or automated tracking.
- No geocoding — delivery eligibility uses a postal-code list.
- No real-time delivery tracking.
- No mixed fulfillment (pickup + delivery in one order).
- No scheduled downgrade.
- No self-service producer plan signup or payment.
- No delivery address storage anywhere.
- No checkout address entry.
- No cross-producer trade orders.
- No free-form multi-skill trades (must reference at least one skills-wanted entry).
- No downvotes on feedback (up-only).
- No comment threads on feedback.
- No SMS for feedback.
- Feedback board visible only to logged-in members.
- No "Recommended" sort (deferred until recommendations engine exists).
- No "Other" product grouping (deferred).
- No in-app notifications (SMS-only).
- No public bid reliability metric (internal admin flags only).
- No automated discount **evaluation engine** or coupon stacking (v1.17 ships **producer threshold display** on vendor cart only — §5.23).
- No featured placement or sponsored **product** injection in browse/home (v1.16 deferred; see §19). The **sponsor producers directory** (producer-centric list on `/sponsors`) is separate and does not change organic browse ranking.

## 5. Data model

### 5.1 Entities

| Entity | Key fields |
|---|---|
| **Person** | id, email, password_hash, display_name, phone_e164, sms_opt_in, postal_code (nullable, 5-digit US), trust_badge_tier (`new \| established \| trusted`), trust_badge_updated_ts (nullable), created_ts |
| **ProducerProfile** | person_id (PK, producer), slug (unique, URL-safe), tagline (nullable, ≤200 chars), logo_media_upload_id (nullable), profile_video_media_upload_id (nullable), updated_ts |
| **OrderTrustRating** | id, order_id, rater_id, ratee_id, score (integer 1–5), feedback_text (nullable, ≤1000 chars), submitted_ts, voided_ts (nullable; admin fraud void excludes from badge math), unique (order_id, rater_id) |
| **Role** | person_id, role (`member \| producer \| admin \| founder`), granted_ts |
| **PickupLocation** | id, producer_id, label (nullable), street_address, city, state (2-letter US), postal_code, notes (nullable), pickup_hours (JSON array of `{day_of_week, start_time, end_time}` in producer timezone), status (`active \| removed`), created_ts |
| **ProducerPlan** | id, producer_id (unique), tier (`free \| paid`), paid_through_ts (nullable), sponsor_through_ts (nullable), notes (nullable), updated_ts |
| **ProducerDeliveryConfig** | producer_id (unique), delivery_available_default (boolean), delivery_radius_zips (JSON array, nullable), delivery_fee_cents (nullable) |
| **Product** | id, producer_id, name, description, grouping (`food \| livestock`), **food_fulfillment_kind** (nullable enum `ready_now \| made_for_pickup`; set only when `grouping = food`; null for livestock and legacy food), size_value (numeric > 0), size_unit (enum), size_unit_note (nullable), default_batch_quantity (nullable), status (`draft \| active \| paused`), created_ts |
| **ProductMedia** | id, product_id, kind (`image \| video`), url, poster_url (video only), position, uploaded_ts |
| **ProductChannel** | product_id, channel (`buy_now \| auction \| trade`), enabled, config (JSON) |
| **Batch** | id, product_id, creation_event_id, pickup_location_id, mode (`batch \| made_to_order`), production_quantity (nullable; required for `batch` when no group pool; null on rows when pool active — see §5.3), available_quantity (nullable; null = unlimited or pool-backed), **lead_time_days** (nullable; required on MTO **offering** rows when not pool-canonical; null on `batch` mode and on materialized MTO slices), **max_units_per_pickup_day** (nullable; MTO offering per-row field — **ignored for reservation** when `BatchCapacityPool` exists for the group), **max_pickup_days_ahead** (nullable; MTO offering; pool-canonical when sharing enabled), **source_offering_batch_id** (nullable FK → Batch; set on materialized MTO slices only), open_ts, close_ts, ready_ts, effective_pickup_window (JSON; null on MTO offering at create; snapshot on `batch` mode and materialized slices), pickup_window_override (JSON, nullable), paused (boolean), notes (nullable; producer-visible announcement — deferred to v1.16), status (`scheduled \| open \| closed \| ready \| picked_up \| cancelled`), created_ts, ready_actual_ts, picked_up_ts, archived_at (nullable; producer hide — row retained) |
| **BatchCapacityPool** | `creation_event_id` (PK, 1:1 with a creation group that opts in), `production_quantity` (nullable — batch-mode group cap), `available_quantity` (nullable — batch-mode pool stock), `max_units_per_pickup_day` (nullable — MTO group daily throughput; optional fairness throttle on batch-mode Case 3 pool only), `lead_time_days` (nullable — MTO canonical; **0** on Case 3 batch pool), `listing_open_ts` (nullable), `listing_close_ts` (nullable), `max_pickup_days_ahead` (nullable), **`member_picks_handoff_date`** (boolean, default **false** — batch-mode only; when true, members choose handoff local date at checkout per §5.3), `created_ts`. **Presence of a row means capacity sharing enabled**; absence means legacy per-batch / per-offering counters. |
| **MtoCapacityGroupDayCap** | `creation_event_id`, `pickup_local_date` (DATE, producer timezone calendar date), `committed_units` (integer ≥ 0), PK (`creation_event_id`, `pickup_local_date`), FK → `BatchCapacityPool` ON DELETE CASCADE. Group-scoped lock target for MTO per-day reservation when pool exists. |
| **Auction** (internal name; user-facing "Bid") | id, batch_id, quantity (integer ≥ 1), reserve_cents (nullable), starts_ts, ends_ts, confirm_window_hours (integer, default 24), status (`open \| closed \| cancelled`), winning_bid_id (nullable), created_ts, closed_ts |
| **Bid** | id, auction_id, member_id, amount_cents, placed_ts, status (`active \| won \| lost \| withdrawn \| provisional`) |
| **Order** | id, member_id, producer_id, batch_id, **checkout_group_id** (nullable FK → **VendorCheckoutGroup**; set for vendor-cart checkouts and optional single-order groups), status (`ordered \| ready \| picked_up \| cancelled`), payment_preference (`cash \| trade \| either \| qr`), member_note (nullable), sale_channel (`buy_now \| auction \| trade \| queue`), winning_bid_id (nullable), fulfillment_method (`pickup \| delivery`), pickup_location_snapshot (JSON), delivery_fee_cents (nullable), **allocated_discount_cents** (nullable; vendor-cart proportional share of group discount at commit), settled_amount_cents (nullable), settled_notes (nullable), picked_up_source (`producer \| buyer \| auto`, nullable), requested_ts, ready_ts, picked_up_ts |
| **VendorCheckoutGroup** | id, member_id, producer_id, placed_at, subtotal_cents, discount_cents (default 0), discount_rule_snapshot (JSON, nullable), line_count, order_count, delivery_fee_cents (nullable — food F2 group fee), display_ref (nullable short ref, e.g. `VC-7F3A`), sale_channel (`buy_now \| trade`), member_note (nullable), fulfillment_method (`pickup \| delivery`); indexes on (member_id, placed_at) and (producer_id, placed_at) |
| **Cart** | id, member_id, producer_id, **grouping** (`food \| livestock` — homogeneous lines only), sale_channel intent (`buy_now \| trade` — v1: separate carts), updated_ts; unique per (member_id, producer_id, grouping, sale_channel) or equivalent session key |
| **CartLine** | id, cart_id, product_id, batch_id (nullable — dated `batch` row or materialized slice), offering_batch_id (nullable — MTO offering when date not yet materialized), pickup_local_date (nullable — required for MTO lines), quantity, unit_price_cents (buy-now snapshot), created_ts, updated_ts; at most one line per `batch_id` (or per MTO materialization key) per cart |
| **ProducerCartDiscount** | id, producer_id, status (`active \| paused`), minimum_subtotal_cents, discount_type (`percent \| fixed_cents`), discount_value, label (member-facing), updated_ts — **v1: one active rule per producer** recommended |
| **OrderItem** | id, order_id, product_id, quantity, unit_price_cents |
| **OrderSkillWanted** | order_id, skill_wanted_id (composite PK) |
| **QueueEntry** | id, member_id, product_id, batch_id (nullable; set if target date specified), quantity, position (FIFO per product), joined_ts, target_date (nullable), status (`waiting \| notified \| fulfilled \| cancelled \| expired`), notified_ts |
| **SkillWanted** | id, producer_id, skill (short text), description (nullable, up to 300 chars), status (`active \| removed`), created_ts |
| **KeywordAlert** | id, member_id, keyword (lowercase, trimmed), status (`active \| paused`), created_ts, last_notified_ts (nullable) |
| **ProductSubscription** | id, member_id, product_id, status (`active \| paused`), created_ts, last_notified_ts (nullable) |
| **PaymentQR** | id, person_id, platform (`venmo \| cashapp \| paypal \| monero \| bitcoin \| other`), label (nullable), handle (nullable, up to 100 chars), qr_image_url, note (nullable), status (`active \| removed`), created_ts |
| **MediaUpload** | id, person_id, product_id (nullable), kind (`image \| video \| qr \| producer_logo \| producer_profile_video`), status (`pending \| processing \| ready \| failed \| orphaned`), source_url, processed_url, poster_url, bytes, content_type, created_ts, ready_ts |
| **Feedback** | id, person_id, title (short text), description (nullable), status (`open \| planned \| in_progress \| done \| declined`), admin_note (nullable, visible to members), created_ts, updated_ts |
| **FeedbackVote** | id, feedback_id, person_id, created_ts — unique (feedback_id, person_id) |
| **ProblemReport** | id, person_id, title (short text), description (required — steps to reproduce), page_url (nullable), user_agent (nullable, captured server-side from request), status (`open \| investigating \| resolved \| closed`), admin_note (nullable, admin-only), created_ts, updated_ts |
| **SystemConfig** | single row: … (see §17), including media caps, **producer capacity caps** (active products and non-terminal batches per product), **`mto_max_pickup_days_ahead`** (default **60**; eligible-date horizon when offering `max_pickup_days_ahead` is null), `trust_rating_window_days` (default 14), `trust_badge_established_min_weighted` (3), `trust_badge_trusted_min_weighted` (10), `trust_badge_established_min_average` (4.0), `trust_badge_trusted_min_average` (4.5), `trust_badge_new_max_weighted` (2) |
| **AdminAction** | id, admin_id, action, target_person_id (nullable), target_entity_type (`person \| store \| product \| batch \| auction \| order \| order_trust_rating \| feedback \| problem_report \| dispute \| promotion \| system_config`), target_entity_id (nullable), reason (required), ts |

### 5.2 Rules

- A **Product** belongs to exactly one producer. Grouping is `food` or `livestock`.
- A **Product** must have at least one channel enabled (buy_now, auction, trade).
- A **Product** size: `size_unit "each"` for livestock; food uses standard units (`g, kg, oz, lb, ml, l, fl_oz, gal, half_gallon, pint, quart, each, dozen, half_dozen, other`).
- A **Batch** belongs to one product, references one pickup location, has a `creation_event_id` (unique per creation event; single-batch = one per event, multi-batch = shared across the group).
- A **Batch** in `batch` mode requires `production_quantity` on the row **or** on an active **`BatchCapacityPool`** for its `creation_event_id`; `available_quantity` on the row starts at `production_quantity` and decrements per row **unless** a pool exists (then row counters are null and the pool is authoritative — §5.3).
- A **Batch** in `made_to_order` mode: `production_quantity` is optional (safety cap); `available_quantity = null` if no cap, else starts at the cap.
- A **Batch** in `made_to_order` mode is either an **offering** (`source_offering_batch_id` null) or a **materialized pickup slice** (`source_offering_batch_id` → offering). Offering rows hold `lead_time_days`, optional `max_units_per_pickup_day`, optional `max_pickup_days_ahead`, and a **listing** `open_ts`/`close_ts` (no pickup calendar date at create). Slice rows hold a full schedule and `effective_pickup_window` for one local pickup date (see §5.3).
- A **Batch** `mode` is **immutable after open**. To change, cancel and recreate.
- A **Batch** `status` transitions: `scheduled → open → closed → ready → picked_up`, with `cancelled` reachable from any state.
- A **Batch** cancel cascade: cancels `ordered` and `ready` orders, cancels queue entries targeting it, cancels open bids on it (notifies bidders), releases reserved stock, notifies members.
- An **Auction** (Bid) requires `batch.mode = batch`. `ends_ts + confirm_window_hours ≤ batch.close_ts`. `quantity ≥ 1`. Auction open reserves `quantity` from row `available_quantity` **or** from **`BatchCapacityPool.available_quantity`** when the batch belongs to a capacity group.
- A **Bid** must be ≥ `current_high + auction_bid_minimum_cents` ($1.00 default) or, if first bid, ≥ reserve (or any amount if no reserve). Bids after `ends_ts` are rejected at API.
- A **Bid** is binding; cannot be withdrawn by the bidder.
- An **Order** is scoped to one member, one producer, **one batch**. Different batches = different orders.
- An **Order** from a batch has `fulfillment_method` (pickup or delivery) chosen by the buyer.
- An **Order** from queue promotion: `sale_channel = queue`, `batch_id` set to the promoted batch.
- An **Order** from bid win: `sale_channel = auction`, one `OrderItem`, `winning_bid_id` set, `batch_id` = auction's batch.
- An **Order** from skills-wanted trade: `sale_channel = trade`, one or more `OrderSkillWanted` rows (same producer), `batch_id` nullable (the actual goods are negotiated offline).
- An **Order** has no `delivered` status. Terminal handoff is always `picked_up` (pickup or delivery). Every completed order — `buy_now`, `auction`, `queue`, or `trade` — must pass `ready` then `picked_up` before trust ratings apply (§5.19).
- A **QueueEntry** references one product; `batch_id` set only if the member specified a target date (and that date matches an open batch). Position is FIFO per product. Entries roll over between batches when not promoted. Specific-date entries expire after 30 days if no matching batch is created.
- A **KeywordAlert** matches `Product.name` and `SkillWanted.skill`. Fires on batch opening and skills-wanted creation (not on product publish). Grouping-agnostic; SMS includes grouping label.
- A **ProductSubscription** fires on every new batch of that product.
- A **PaymentQR** is user-uploaded; not generated or verified by the platform. Handle is optional (up to 100 chars).
- A **ProducerPlan** `tier` is the plan the producer is on; **effective tier** (display and legacy checks) is `paid if (tier == paid AND paid_through_ts > now) else free`. **Elevated producer limits** (`hasElevatedProducerLimits`) are true when effective tier is `paid` **or** `sponsor_through_ts > now` (see §5.12.1). Capacity and media caps use elevated limits, not effective tier alone.
- **Delivery** eligibility: buyer has `postal_code` set, ZIP is in the product's effective ZIP list, and all order items are delivery-eligible. No address is stored.
- **`SystemConfig`** is a single row. Founder-editable fields listed above; media caps apply to new uploads only.
- **`AdminAction`** is append-only. Every admin write operation creates one row with a reason.
- **Product reviews** do not exist; see **transaction trust** (§5.19).
- **No in-app notification screen**; SMS is the notification channel.
- **Feedback** is up-only, anonymous, 24h edit window while `open`, members-only (improvements and feature requests only — not bugs).
- **Problem reports** are private, submit-only for members (no member list/history in v1); admin sees submitter identity; never merged into Feedback.
- **Founder** cannot be demoted; only founder edits `SystemConfig`; only founder transfers the founder role.
- **Capacity group (shared pool):** all `Batch` rows in a `creation_event_id` either share one optional **`BatchCapacityPool`** or none — never mixed. **Forbidden at create:** `batch` + `made_to_order` in one sharing group; two MTO offerings with different `max_units_per_pickup_day` / listing settings when pool-backed. Capacity sharing is **not** inferred from `count(batch) > 1` (legacy P10 multi-batch at one location keeps per-row quantity).
- **`Product.food_fulfillment_kind` (food only):** API rejects non-null when `grouping = livestock`. When set, presets batch-create `mode` and member/producer copy (§5.22). Does not retro-change open batches.
- **One food style per product (strict):** API warns or blocks creating a listing of the opposing style while the same food product has non-terminal batches of the other style (`batch` dated rows vs open MTO offering).
- **Food auctions (v1):** hide bid/auction UI on food products; do **not** add `grouping === food` rejection on `POST /auctions` (future food auctions allowed). Livestock bid rules unchanged.
- **Vendor cart:** one cart per (member, producer, `grouping`, sale_channel intent). API rejects mixed `food` + `livestock` lines. Cart does not reserve stock until commit; checkout is all-or-nothing across N orders (§5.23).
- **UC-SC-08** applies **per order at commit** — vendor cart multi-product checkout is allowed under Model A because each order still has one `batch_id` and matching `OrderItem.product_id`.

### 5.3 Batch lifecycle and stock

| From | To | Trigger |
|---|---|---|
| — | scheduled | Batch created with `open_ts > now` |
| — | open | Batch created with `open_ts ≤ now` |
| scheduled | open | Background job at `open_ts` (fires keyword alerts and ProductSubscription notifications) |
| open | closed | Background job at `close_ts` |
| open / closed | ready | Producer marks ready (manual). Sets `ready_actual_ts`. Notifies members with orders. |
| ready | picked_up | Producer marks picked up (manual) OR auto-confirm after `order_auto_confirm_days` (for orders not marked picked up) OR buyer confirms receipt. Sets `picked_up_source`. |
| any | cancelled | Producer or admin cancels with reason. Cascades. |

**Stock:**
- `batch.available_quantity` starts at `production_quantity` (or null for uncapped made_to_order).
- Decrements on: order creation (buy_now / trade / queue-promoted), auction open (reserves `quantity`).
- Releases on: order cancellation, auction cancellation (or no-winner close), queue entry cancellation.
- Sold out when `available_quantity = 0` (for capped batches).
- Uncapped made_to_order: `available_quantity = null` (always available until producer pauses or batch closes).

**Capacity groups (shared pool — CMC-169):**

| Term | Meaning |
|------|---------|
| **Creation group** | All `Batch` rows with the same `creation_event_id` (P10 / P12 UI grouping). |
| **Capacity group** | Creation group with a **`BatchCapacityPool`** row — listing capacity and MTO per-day caps are **shared** across rows. |
| **Legacy multi-batch group** | Same `creation_event_id`, **no** pool — current per-row `production_quantity` / `available_quantity` behavior. |

**Batch mode — group listing pool**

- **Creation:** roving multi-batch flow (§6.5) picks **multiple pickup locations** and date range/frequency; producer sets **one** `production_quantity` for the group. System creates N batch rows (each: schedule, `pickup_location_id`, `effective_pickup_window`) plus one **`BatchCapacityPool`** with `production_quantity` and `available_quantity = production_quantity`. Row `production_quantity` / `available_quantity` are **null** when the pool is authoritative (prevents drift).
- **Close time:** one **`close_ts`** for the entire capacity group — every batch row stores the **same** value (derived once at create from the shared close-time pattern).
- **Reservation** (order, queue promotion, auction open): in one transaction, `SELECT … FOR UPDATE` on **`BatchCapacityPool`** for the row's `creation_event_id`; decrement `pool.available_quantity`; sold out when pool hits 0. Lock the batch row for status/pause/close acceptance, **not** for quantity.
- **Release:** order cancel, auction cancel/no-winner, queue cancel — increment pool `available_quantity` (capped at `production_quantity`).
- **Display:** member and producer UIs show **group** remaining on each buyable row when pool active (same number on all rows). P12 shows shared quantity **only on the group header** (not repeated per row — §6.5).

#### Ready now — member-chosen handoff date (food Case 3)

**Creation (P9 path):**

- Producer creates **one open listing anchor** (or minimal group): `food_fulfillment_kind = ready_now`, `mode = batch`, **`BatchCapacityPool`** with `member_picks_handoff_date = true`, `production_quantity` / `available_quantity`, pickup location, listing close pattern, optional `max_pickup_days_ahead`, optional `max_units_per_pickup_day`.
- **No pickup date at create** (hidden in UI). **Do not** require N pre-generated dated rows for purchase. Optional **placeholder anchor** batch row may exist for `creation_event_id`, jobs, and keyword-alert open semantics — implementation may use a single `open` row with null row quantities and pool flag, or the first materialized row; spec requires **buy path** not depend on producer picking dates up front.
- P10 week-of-rows path **unchanged**; Case 3 is **not** P10.

**Eligible handoff dates (member picker):**

- Reuse MTO eligible-date rules **except** capacity source:
  - (1) `d`'s DOW in `pickup_location.pickup_hours`;
  - (2) **`lead_time_days = 0`** — `d >= startOfDay(order_ts, producer TZ)` (DST-tested);
  - (3) `d` within horizon: `earliest … earliest + resolveMaxPickupDaysAhead(pool)` calendar days;
  - (4) **Global pool:** `pool.available_quantity >= requested_qty` (evaluated at commit under lock, not per-day "dynamic schedulable" sum);
  - (5) **Optional per-day throttle:** when `pool.max_units_per_pickup_day` set, `dayCapRemaining(creation_event_id, d) >= requested_qty` using **`MtoCapacityGroupDayCap`** in the same transaction as pool decrement.
- **API:** extend eligible pickup dates endpoint (or sibling route) accepting **pool anchor** `batch_id` / `creation_event_id` when `member_picks_handoff_date = true`; return disabled reasons consistent with MTO (`before_earliest`, `not_pickup_day`, `beyond_horizon`, `day_cap_full`, `pool_sold_out`).

**Order commit (buy now / vendor cart):**

1. Validate product kind `ready_now`, pool flag set, listing open, quantity ≤ `pool.available_quantity`.
2. Transaction: `SELECT … FOR UPDATE` **`BatchCapacityPool`**; optional lock **`MtoCapacityGroupDayCap`** row for `(creation_event_id, pickup_local_date)` if per-day cap enabled.
3. Decrement `pool.available_quantity`; increment group day cap committed units when cap enabled.
4. **Find or create** materialized **`batch`** row for `(creation_event_id, pickup_location_id, pickup_local_date)` with schedule from location `pickup_hours` on `d` (same batch schedule math as MTO slice materialization: `effective_pickup_window`, `close_ts`, `ready_ts`).
5. Create `Order` with `batch_id` = materialized row id; `sale_channel = buy_now`.

**Sold out:**

- Listing accepts no new orders when **`pool.available_quantity = 0`** (authoritative). Optional per-day cap does **not** alone sold-out the listing while pool > 0.
- When pool hits 0: **close** acceptance for new orders on the creation group (pool listing `close_ts` or status transition per implementation); existing orders on materialized rows follow normal lifecycle. Member-visible: M5 primary card shows **Sold out**; eligible-dates API returns empty with `pool_sold_out`.

**Release:** order cancel → increment pool (cap at `production_quantity`); decrement `MtoCapacityGroupDayCap` when per-day cap was used.

**Concurrency:** integration test — two simultaneous commits for the **last** pool unit with **different** `pickup_local_date`; exactly one succeeds; other fails with defined error (e.g. `insufficient_pool_quantity` / reuse stock error code).

**MTO — group-scoped day caps and dynamic capacity**

- **Roving MTO create:** multiple **offering** rows (one per location), one `creation_event_id`, one pool with canonical `max_units_per_pickup_day`, `lead_time_days`, `listing_open_ts` / `listing_close_ts`, `max_pickup_days_ahead` (validated identical across offerings at create).
- **Per-local-date cap:** when pool exists, `dayCapRemaining` and reservation use **`MtoCapacityGroupDayCap`** keyed by `(creation_event_id, pickup_local_date)` in **producer timezone** (same convention as single-offering MTO). `committed(d)` sums quantities across **all** materialized slices / orders in the group with pickup local date `d` at **any** location.
- **`computeMtoDynamicSchedulableCapacity`:** `committedUnitsByDate` loaded **group-wide**; `maxUnitsPerPickupDay` from pool; pickup-hour eligibility remains **per offering location**. One calendar day filling must **not** close the whole listing while other eligible dates (any location) still have headroom (CMC-164 behavior at group scope).
- **Eligible pickup dates API:** still scoped per **offering batch id**; cap checks use group committed units for each candidate `d`.

**Queue promotion (capacity group):**

- When promoting to a batch in a sharing group, reserve from the **group pool**. The job may promote to **any** open batch row in the group whose pickup **local calendar date** matches the queue entry's `target_date` (FIFO per product unchanged).
- When pool has `member_picks_handoff_date`, queue entries with `target_date` may promote to **materialized or existing** batch row matching local date; stock from **pool** (same as capacity group batch pool).

**Member checkout:**

- No location picker. Member selects a **concrete buyable row** (dated `batch` row or MTO offering + pickup date → slice), **except** food **ready now** with `BatchCapacityPool.member_picks_handoff_date`: member selects **pickup local date** at checkout (M6); server materializes the `batch` row at commit.
- **Order confirmation (M7):** when the product has **multiple open capacity-group rows on the same local pickup date** at **different** locations, show a **non-blocking warning** (e.g. "You're ordering for [location A]. Other same-day pickups for this product: [B, C]."). **`member_note`** carries coordination intent.
- **Member order edit (M9, v1):** while `order.status = ordered` and before batch close, the member may edit quantity (stock / MTO day-cap revalidation), **`member_note`** (no producer SMS), MTO **pickup local date** (slice materialization), and — for **roving MTO capacity groups only** — switch among **same-local-date sibling offerings** at a different location (moves `batch_id` + slice + `pickup_location_snapshot` without changing pool stock when quantity and date are unchanged). Dated **`batch` mode** row / pickup-slot switches and delivery fulfillment changes are not editable. Producer receives transactional **`order_updated`** SMS on quantity, pickup date, or pickup location changes only (not note-only).

**Concurrency:** pool or group day-cap row lock must participate in the same transaction as today; integration tests for two simultaneous commits depleting the last **group** unit on two different batch rows, and two MTO orders same local date at different locations.

**Made-to-order offering vs materialized slice:**
- **Offering** (`mode = made_to_order`, `source_offering_batch_id` null): producer-defined **lead time (calendar days in producer timezone)**, pickup **location**, optional **`max_units_per_pickup_day`**, optional **`max_pickup_days_ahead`** (eligible-date horizon; when null, `SystemConfig.mto_max_pickup_days_ahead`), and **listing** `open_ts`/`close_ts` (when new orders are accepted — not derived from a create-time pickup date). **`production_quantity` / `available_quantity` are null** on offerings: schedulable capacity is **dynamic** — the sum of per-day headroom on eligible pickup days within `listing open…close ∩ lead-time/horizon`, decreasing as calendar days drop out or a day fills; an offering is sold out only when no eligible day can accept quantity 1, not when one calendar day hits its cap. **`effective_pickup_window` is null** at create. Pause, close early, and cancel use existing batch controls; pause blocks new orders on the offering; close early ends acceptance without cancelling in-flight orders.
- **Materialized slice** (`mode = made_to_order`, `source_offering_batch_id` → offering): one row per `(offering, pickup_location, pickup_local_date)`; created or found at order commit; lifecycle (`scheduled`/`open`/`closed`/`ready`/`picked_up`) unchanged for producer ops, reminders, and jobs. Schedule (`close_ts`, `ready_ts`, `effective_pickup_window`) computed at materialization from location `pickup_hours` on the member-selected local date `d` via existing batch schedule math; slice `close_ts = min(offering.close_ts, pattern-before-pickup on d)` so the member cannot select a day past order cutoff.
- **Materialized handoff row** (`mode = batch`, `source_offering_batch_id` null, pool `member_picks_handoff_date`): see Case 3 above; **not** an MTO offering; does not use offering null-quantity dynamic capacity rules.
- **Member pickup date** is chosen at order time on an open offering; **default** = earliest eligible local date; member may pick **any later eligible** date within the horizon. **Eligible date `d`:** (1) day-of-week in `pickup_location.pickup_hours`; (2) `d >= startOfDay(order_ts, producer TZ) + lead_time_days` (calendar days; DST-tested); (3) **`dayCapRemaining(offering, d) >= requested_qty`** when `max_units_per_pickup_day` set. **Horizon:** search default and picker from `earliest` forward at most `resolveMaxPickupDaysAhead(offering)` calendar days (`offering.max_pickup_days_ahead ?? SystemConfig.mto_max_pickup_days_ahead`). Dates beyond the horizon are ineligible (UC-SC-136).
- **Per-pickup-day cap:** when `max_units_per_pickup_day` is set on the offering **or** on **`BatchCapacityPool`** for a roving offering group, sum of line **quantities** on local date `d` cannot exceed the cap — **per offering** when no pool; **summed across all offerings/slices in the capacity group** when pool exists; order create rejects with `mto_pickup_day_capacity_exceeded`; reservation in the **same transaction** as stock lock (AGENTS.md concurrency).
- **Producer batch cap (§5.12.1):** only MTO **offering** rows count toward per-product non-terminal batch cap; **materialized slices** do not increment the cap.
- **`batch` mode** is unchanged: producer sets pickup date at create; member selects among pre-created batch rows. Auction not allowed on `made_to_order` (offering or slice).

**Delete (hard remove):**
- Producer may delete a batch (`DELETE /api/batches/{id}`) only when it has **zero orders** and status is **`scheduled`**, **`open`**, or **`cancelled`**.
- The row is removed from the database. Associated auctions and queue entries must not exist in a deletable state (zero orders implies none in practice for committed stock).
- If the batch has orders or lifecycle has progressed beyond delete eligibility, the API returns **422** with guidance to **archive** when orders exist.

**Archive (producer hide):**
- Producer may archive (`POST /api/batches/{id}/archive`) when delete is **not** allowed and the batch is not already archived.
- Archive is allowed when the batch has **one or more orders** (any status, including `open` or `scheduled`), **or** when status is **`closed`**, **`ready`**, or **`picked_up`** with zero orders.
- **`cancelled`** with zero orders is **delete** only, not archive. **`cancelled`** with orders → archive (delete blocked by orders).
- Batches that are eligible for delete cannot be archived (producer should delete instead).
- Sets `archived_at` to the archive time. **No hard delete**; orders, admin views, and historical references keep the batch id.
- **Visibility:** Archived batches are omitted from producer batch lists (product detail, batch group list, multi-batch group counts, cross-product batches list) and from member **buyable** catalog queries (browse, product detail open/scheduled lists). They are not removed from order history or admin triage. Direct navigation to batch management by id may still load the row for support (read-only actions only if implemented).
- **Unarchive** is not in v1.16.

**Batch group bulk delete and archive (P12):**
- Applies the same per-batch eligibility rules above to every **non-archived** batch sharing a `creation_event_id`.
- **Delete all** and **Archive all** are **all-or-nothing**: the operation runs only when every batch in the group qualifies; otherwise the API returns **422** and the UI keeps the action disabled with a qualify count.
- **Cancel all** is not all-or-nothing; it cancels each eligible batch and skips the rest (see §6.5).
- Endpoints: `DELETE /api/batches/group/{creation_event_id}`, `POST /api/batches/group/{creation_event_id}/archive` (alongside existing group cancel).

### 5.4 Bid (internal `Auction`) lifecycle

1. **Open** — created with `starts_ts ≤ now`, `ends_ts + confirm_window_hours ≤ batch.close_ts`. Stock reserved.
2. **Bidding** — bids ≥ `current_high + $1.00` accepted. Bids after `ends_ts` rejected at API.
3. **Close** — at `ends_ts` (background job): no bids → `closed`, no winner, stock released; highest below reserve → `closed`, no winner, stock released; highest ≥ reserve (or no reserve) → provisional winner, SMS with confirm link.
4. **Winner confirmation** — within `confirm_window_hours` (default 24, configurable per auction): confirmed → `won`, order created, stock committed; not confirmed → win lapses, next-highest bidder notified, stock remains reserved.
5. **Producer cancels** — before close; bids `lost`; bidders notified; stock released.
6. **Batch pause/cancel** — cancels auction; bids `lost`; stock released.

### 5.5 Queue lifecycle

1. Member joins queue for a product. `target_date` optional.
2. Position assigned FIFO per product.
3. When a new batch opens (for that product):
   - Queue entries with no `target_date` promote FIFO up to batch `production_quantity`.
   - Queue entries with `target_date` matching the batch's pickup date promote FIFO up to `production_quantity` (or pool available quantity when capacity group — may target **any** open row in the group with matching **local** pickup date).
4. Promoted entries become orders (`sale_channel = queue`); stock reserved; member notified (transactional SMS).
5. Non-promoted entries remain `waiting` and roll to the next batch.
6. Specific-date entries with no matching batch created within 30 days → `expired`; member notified.
7. Member can leave queue anytime (`cancelled`).

### 5.6 Keyword alerts and product subscriptions

**KeywordAlert lifecycle:**
1. Member creates a keyword (e.g., "milk").
2. Fires on:
   - Batch opening (any new open batch for a product with keyword in name).
   - Skills-wanted creation (new active entry with keyword in skill).
   - Product publish does **not** fire keyword alerts (members are notified when a matching batch opens).
3. One SMS per product per event per member. Rate limit: 5/day sub-limit; 10/day global marketing limit; digest beyond.

**ProductSubscription lifecycle:**
1. Member taps "Notify me" on a product.
2. Fires on every new batch of that product (batch opening).
3. Counts toward 10/day marketing limit; digest beyond.

### 5.7 Order and batch relationship

- Every order has a `batch_id` (nullable only for skills-wanted trades with no product).
- A member can have multiple orders with the same producer (one per batch).
- The order's `ready_ts` mirrors the batch's `ready_actual_ts`.
- Order cancellation releases stock back to the batch.

**Order status — handoff complete (`picked_up`):**

- **Valid transitions:** `ordered → ready → picked_up`, or `cancelled` from `ordered` or `ready`. Skipping `ready` is invalid (UC-SC-15).
- **`picked_up` = transaction complete at handoff**, not only physical pickup at a farm. It applies when `fulfillment_method` is **`pickup` or `delivery`**. Field names `picked_up_ts` and `picked_up_source` are used for both (no parallel `delivered` enum).
- **All sale channels** (`buy_now`, `auction`, `queue`, `trade`) use the same lifecycle and must reach `picked_up` for trust ratings, revenue reconciliation, and terminal order state.
- **Entering `picked_up` from `ready`:** producer marks handoff complete, buyer confirms receipt, or daily auto-confirm after `order_auto_confirm_days` since batch `ready_actual_ts` (sets `picked_up_source` to `producer`, `buyer`, or `auto`).
- **Delivery:** SMS and UI copy differ from pickup (arrange delivery to buyer ZIP; no pickup-window reminder SMS), but status transitions and completion rules are identical.
- **Batchless trade orders** (`batch_id` null): producer marks the **order** `ready` then `picked_up` when there is no batch to drive `ready` (build must not require `batch_id` for those transitions).

### 5.8 Media constraints

Caps depend on **`hasElevatedProducerLimits`** for the producer (§5.12.1): elevated → paid-tier `SystemConfig` media fields; otherwise free-tier fields. (Implementation today may still read effective tier only until Phase 1 caps ship.)

**Images:**
- Free: 6 per product; Paid: 12 per product.
- Client-side preprocessing required: resize to max 2400px, WebP q80, strip EXIF.
- Server-side: Sharp variants (thumb, card, hero) + AVIF fallback.
- Max processed image bytes: 8 MB (from `SystemConfig`).

**Video:**
- Free: 1 per product, 60s max; Paid: 3 per product, 180s max.
- No file size cap — Mux Direct Upload (`@mux/upchunk`).
- Duration enforced after Mux ingest; rejected if exceeded.

**Failure handling:** `failed` status; retry; 3 consecutive failures on same file → support nudge. Orphan cleanup after 24h.

**Graceful degradation on plan expiry:** existing media preserved; producer can't add beyond free caps until renewed; no media deleted.

### 5.9 Payment QR codes

- Uploaded image (PNG/JPEG, max 2 MB processed), stored in R2 via `MediaUpload` (`kind = qr`).
- Platforms: `venmo | cashapp | paypal | monero | bitcoin | other`.
- Optional `handle` (up to 100 chars) — account identifier shown below QR on order detail and Support modal.
- **Display:** product page shows platform labels only (no QR, no handle). Order detail shows QR + handle + copy. Support modal shows QR + handle + copy. No QRs on browse.
- Disclaimer everywhere QRs are shown: "This QR code was uploaded by [name]. [Platform] does not verify payment destinations. Confirm the recipient before paying."
- Admin can remove with reason (logged).

### 5.10 Pickup locations

- Structured US address (street, city, state, ZIP).
- Optional label and notes.
- `pickup_hours` — recurring weekly windows (JSON array of `{day_of_week, start_time, end_time}` in producer timezone).
- Soft-delete blocked if any active batches reference the location.
- Batch snapshots effective pickup window at creation.
- Display: browse/product detail shows city + ZIP only. Order detail, SMS, producer dashboard show full address (for pickup).

### 5.11 Delivery

**Producer-level defaults (`ProducerDeliveryConfig`):**
- `delivery_available_default` — applies to new products.
- `delivery_radius_zips` — default ZIP list (JSON array of 5-digit strings).
- `delivery_fee_cents` — default per-order fee (null = free).

**Per-product overrides (`Product`):**
- `delivery_available` — boolean.
- `delivery_radius_zips_override` — JSON array, nullable.
- `delivery_fee_cents_override` — nullable.

**Effective resolution:**
```
effective_zips = product.delivery_radius_zips_override ?? producer.delivery_radius_zips
effective_fee  = product.delivery_fee_cents_override  ?? producer.delivery_fee_cents
```

**Order fee aggregation:** `Order.delivery_fee_cents` = max of effective fees across items in the order.

**Eligibility:** buyer `postal_code` set AND in `effective_zips` for all items AND `fulfillment_method = delivery` chosen.

**No address storage.** Full address exchanged offline between buyer and producer. Producer sees buyer ZIP on delivery orders.

**Completion status:** delivery orders still end in `Order.status = picked_up` when the buyer receives goods (see §5.7). There is no separate `delivered` state.

**Livestock:** delivery allowed; pickup defaulted at checkout.

**Display:** product page shows "Delivery available" (no fee) unless the product has a fee override (then "Delivery — $X.XX"). Checkout always shows the fee next to the delivery radio ("Delivery — $5.00" or "Delivery — Free"). Order total updates live.

### 5.12 Producer plans

**Fields:** `tier` (`free | paid`), `paid_through_ts` (nullable), `sponsor_through_ts` (nullable), `notes`.

**Effective tier:** `paid if (tier == paid AND paid_through_ts > now) else free`.

**Sponsor visibility (directory only):** A producer appears on the member **sponsor producers** directory while **either** `sponsor_through_ts > now` **or** effective tier is `paid`. Sponsor visibility does not change trust badges, organic browse sort, or product-card ordering. Setting `sponsor_through_ts` is independent of `tier` and `paid_through_ts` (admin may record offline sponsor months without changing stored tier). Directory visibility does not by itself grant **elevated limits** unless the corresponding timestamps are current (§5.12.1).

**Behavior:** free vs. **elevated** caps from `SystemConfig` (media §5.8; listing and batch caps §5.12.1). On paid-plan expiry, effective tier reverts to free; existing media preserved; new uploads and listing actions follow free limits unless `sponsor_through_ts` is still current. No scheduled downgrade of stored `tier`; cancelling is not extending `paid_through_ts`. Immediate downgrade (rare): admin sets `tier = free` with reason. Expiry of `sponsor_through_ts` removes the producer from the directory only (unless effective tier is still `paid`).

**Admin actions:** set paid-through date; set sponsor-through date; set tier to paid (first-time upgrade); set tier to free (immediate). Paid-tier and free-tier actions preserve `sponsor_through_ts` unless an admin explicitly sets sponsor-through. Plan changes log `AdminAction` and SMS the producer.

**Member surface:** `/sponsors` lists visible producers alphabetically by display name; each row links to `/producers/{slug}` and shows a **Sponsored** label. Empty state links to Support the community (`/?support=open`) with copy that producers sponsor at $10/month offline (policy detail in monetization proposal; not enforced in-app). Requires member sign-in.

### 5.12.1 Producer capacity limits (Phase 1)

**Purpose:** Limit how many **active** listings and concurrent **non-terminal** batches a producer can run on the free tier, with higher limits while **elevated** (`hasElevatedProducerLimits`).

**`hasElevatedProducerLimits` (computed at request/job time):**

```
elevated =
  (tier == paid AND paid_through_ts > now)
  OR (sponsor_through_ts > now)
```

When `elevated` is true, use **paid-tier** `SystemConfig` values for active-product cap, per-product batch cap, **and** media caps (§5.8). When false, use **free-tier** values. This is independent of sponsor **directory** visibility except that both may share `sponsor_through_ts`.

**`SystemConfig` fields (founder-editable; seeded defaults):**

| Field | DB column (snake_case) | Default |
|-------|-------------------------|---------|
| Free max active products | `producer_free_max_active_products` | **10** |
| Elevated max active products | `producer_paid_max_active_products` | **50** |
| Free max non-terminal batches per product | `producer_free_max_batches_per_product` | **5** |
| Elevated max non-terminal batches per product | `producer_paid_max_batches_per_product` | **10** |

Naming follows existing media cap fields (`media_free_*` / `media_paid_*`). Application code uses camelCase on the Prisma model.

**Active product counting:**

- **Counts toward cap:** `Product.status = active` for the producer.
- **Does not count:** `draft`, `paused`.
- **No grandfathering at launch:** when Phase 1 ships, caps apply immediately to all producers (no pre-launch over-cap exception). Producers above the free limit without elevation must reduce via unpause/publish blocks and voluntary pause before taking new active slots; **automatic LIFO pause runs only on lapse** (below), not at initial enforcement.

**Active product enforcement (API):**

Block any operation that would increase `active` count above the producer's current limit (`resolveProducerActiveProductLimit(producerId)` from `SystemConfig` + `hasElevatedProducerLimits`):

| Endpoint / action | Rule |
|-------------------|------|
| `POST /api/products` with `publish: true` (or equivalent create-active) | Reject if `active_count >= limit`. |
| `POST /api/products` default draft | Always allowed. |
| `POST /api/products` with `status: paused` on create (explicit) | Allowed even at active cap (prep listing without going active). |
| `PATCH /api/products/{id}` with `publish: true` (draft → active) | Reject if at cap. |
| `PATCH /api/products/{id}` pause/unpause: `paused` → `active` | Reject if at cap. |
| `PATCH /api/products/{id}` `active` → `paused` | Always allowed (frees a slot). |
| `POST /api/products/{id}/duplicate` | New row is always `draft`; allowed. Publishing the duplicate follows publish rules. |
| Admin override set product `active` | Allowed with reason (`AdminAction`); not subject to producer cap (support path). |

**Batch counting (per product):**

- **Counts toward cap:** `Batch` rows for that `product_id` with `status ∈ { scheduled, open, closed, ready }` (non-terminal). Includes batches on **paused** products (paused products can still hold scheduled/open batches per existing pause semantics).
- **Does not count:** `picked_up`, `cancelled`.

**Batch enforcement (API):**

Reject creation that would exceed the per-product limit (`resolveProducerBatchLimit(producerId)`):

| Endpoint / action | Rule |
|-------------------|------|
| `POST /api/batches` (single create, P9) | Reject if `non_terminal_count + 1 > limit` for the target product. |
| `POST /api/batches/multi` (or group create, P10) | Validate **each** candidate batch; skip invalid rows with warnings in the response (same pattern as past-date skips). If **zero** valid rows remain, return **422** with batch-cap error for the product. |
| Batch status transitions | Do not bypass cap (promotion from cancelled does not apply; new creates only). |

**HTTP error semantics (producer-initiated, non-admin):**

- **Status:** `422 Unprocessable Entity` (consistent with media cap rejections).
- **Body (JSON):**
  - `error` — human-readable English string (shown in UI toast).
  - `code` — machine-readable: `producer_active_product_cap` | `producer_batch_cap`.
  - `limit` — integer cap that applied.
  - `count` — integer current count (before the rejected operation).
  - `elevated` — boolean `hasElevatedProducerLimits` at evaluation time.

**Example messages:**

- Active cap: `"Active product limit reached (10/10). Pause a listing or contact us to upgrade."`
- Batch cap: `"Batch limit reached for this product (5/5). Complete or cancel a batch before creating another."`

**Lapse handling (LIFO auto-pause):**

When a producer **stops** being elevated — i.e. immediately after a transition where `hasElevatedProducerLimits` was true and becomes false because `paid_through_ts` passed and `sponsor_through_ts` is not current (including admin clearing sponsor-through or setting tier free without sponsor) — run **asynchronous remediation** (same daily plan job or a dedicated step in **Producer plan expiry check**):

1. Recompute `active_count` and free-tier `producer_free_max_active_products`.
2. If `active_count <= free_limit`, no product changes.
3. If `active_count > free_limit`, set `Product.status = paused` on excess **active** products in **LIFO** order: **newest first** by `Product.created_ts` descending until `active_count <= free_limit`. Do not delete media or batches; pause product cascades existing pause rules on batches.
4. Log one `AdminAction` per affected producer: `action = producer_cap_lifo_pause`, `target_entity_type = person`, `target_person_id = producer`, `reason` summarizing count paused and trigger (`paid_through_lapsed` | `sponsor_through_lapsed` | `admin_downgrade`).
5. Send **transactional** SMS to the producer summarizing how many listings were paused and the new free limit; link to My plan (P19).

**Not triggered:** initial Phase 1 ship while counts are over free limit without a lapse event (operators resolve manually or producer pauses). Immediate admin **tier = free** **with** active `sponsor_through_ts` does not LIFO-pause until sponsor also lapses.

**Admin and founder surfaces:**

- **A14 Subscriptions:** each producer row shows `active_count / active_limit`, effective tier, `paid_through_ts`, `sponsor_through_ts`, and `hasElevatedProducerLimits`. Flag when `active_count > free_limit` while not elevated (post-lapse remediation queue / manual follow-up).
- **A20 System config:** editor fields for the four producer cap defaults (§17).
- **Founder** edits caps; **admin** edits plan/sponsor dates per §9.9.

### 5.13 Skills wanted

**Fields:** `skill` (required), `description` (optional, ≤300 chars), `status` (`active | removed`), `created_ts`.

**Rules:**
- Producer-level (independent of products).
- Any logged-in member can browse and offer to trade.
- Removing sets `status = removed`; hidden from browse; preserved for existing orders.
- Trade order requires at least one skills-wanted entry (no free-form multi-skill trades).
- Multi-skill trade: one order can reference multiple entries from the **same producer** (via `OrderSkillWanted`).

**Display:**
- Producer profile page (logged-in): full list of active skills with descriptions.
- Product detail: "This producer is looking for: [top 3 skills]" (logged-in).
- "Skills wanted" browse screen: all active entries across producers, grouped by producer.
- Not shown to logged-out visitors.

**Keyword alerts:** fire on skills-wanted creation (producer-created only; not on member actions or trade offers).

**Admin view:** read-only demand signal (no edit/remove by admin).

### 5.14 Feedback

**Fields:** `title` (required), `description` (optional), `status` (`open | planned | in_progress | done | declined`), `admin_note` (nullable, visible to members), `created_ts`, `updated_ts`.

**Rules:**
- Any logged-in member can submit.
- Up-only votes (no downvotes). Anonymous scores.
- Vote rate limit: 20/day per member (from `SystemConfig.feedback_vote_daily_limit`).
- Submitter can edit/delete own feedback within 24h and only while `open`.
- Admin can change status and edit `admin_note`. Cannot delete feedback.
- Not visible to logged-out visitors.
- No SMS notifications.
- Submit screen includes a note: "This feedback is for platform improvements and feature requests. If you have a question or request for a specific producer, please contact them directly (their contact info is on your order detail)."
- **Not for bugs or broken behavior** — members use **Problem reports** (§5.21).

### 5.21 Problem reports

**Fields:** `title` (required), `description` (required — include steps to reproduce), `page_url` (optional; client may pre-fill from `window.location`), optional `screenshot_media_upload_id` (nullable FK → `MediaUpload` with `kind = problem_report_screenshot`; at most one screenshot per report; direct-to-R2 upload with client resize per §media rules), `user_agent` (optional; stored from the `User-Agent` request header on submit, not from the client body), `status` (`open | investigating | resolved | closed`), `admin_note` (nullable, **admin-only**), `created_ts`, `updated_ts`.

**Member rules:**
- Any logged-in member can submit via Settings → **Report a problem** (`/settings/report-problem`).
- Submit screen distinguishes bugs from Feedback (link to Feedback board for ideas/features).
- **Private:** never listed on `/feedback`; no upvotes; no public board.
- **No SMS** on submit or on admin status changes.
- **No member-facing history** in v1 — thank-you state after submit only.
- Members cannot edit or delete submissions after submit (admin triage only).

**Admin rules:**
- Console at `/admin/problem-reports` (admin nav **Problem reports**).
- List newest first, filter by status; expand row shows description, optional page URL, optional screenshot thumbnail (link to full image), user agent, and **submitter** (display name, email, link to user detail) for follow-up.
- Change status with required reason; edit internal `admin_note` with required reason.
- Every change logs `AdminAction` with `action = problem_report_moderation`, `target_entity_type = problem_report`.

**Privacy vs Feedback (§5.14):**

| | Feedback | Problem reports |
|---|---|---|
| Purpose | Platform improvements, feature requests | Bugs, errors, broken flows |
| Visibility | Members-only board, anonymous scores | Admin-only |
| Submitter on admin side | Anonymous (vote scores only) | Identified for follow-up |
| SMS | None | None |
| Member edit window | 24h while `open` | None (v1) |

### 5.15 Settled amount

`Order.settled_amount_cents` (nullable) — recorded by producer at pickup:
- "As confirmed" (default) → null → reporting uses confirmed total.
- "Different amount" → producer enters amount, optionally with `settled_notes`.
- Editable later via order detail.
- **Not visible to the member.** Admin can see it.
- Producer dashboard revenue uses settled amount if set, else confirmed total.

### 5.16 Anti-gaming mitigations

- **Feedback vote rate limit:** 20/day per member.
- **Queue-cancel flag:** member joins/cancels same product's queue ≥3 times in 30 days → Triage "Signals" card.
- **Bid collusion flag:** bidder wins ≥3 bids from same producer with ≥2 resulting orders cancelled or never picked up → Triage "Signals" card.
- **Buyer receipt confirmation:** buyer can confirm receipt independently; auto-confirm after `order_auto_confirm_days` (default 7) if neither party acts; `picked_up_source` records who marked it.
- **OTP rate limits:** 5 sends/hour/phone; 10 verification attempts/code; uniform error responses (don't reveal phone registration status).
- **No public bid reliability metric** (gameable); internal admin flags only.
- **No device/IP logging** in v1.15 (v1.16 consideration).
- **Terms of Service** prohibit shill bidding; admin removal is enforcement.

### 5.18 Producer public profile (branding)

- One **`ProducerProfile`** row per producer (`person_id`). Created on first producer approval or first branding save.
- **`slug`** — unique, URL-safe, derived from display name (or business name field if added later); shown at `/producers/{slug}`. **Public to logged-out visitors.** On slug change, preserve old slug redirect when practical (implementation detail in build task).
- **`tagline`** — optional short business description (≤200 chars).
- **Logo** — at most **one** active logo (`MediaUpload` with `kind = producer_logo`). Uses the same R2 + Sharp pipeline as product images (client resize, EXIF strip). Does not count toward product image caps.
- **Profile video** — at most **one** active profile video (`kind = producer_profile_video`). Mux upload; duration caps match **elevated limits** (60s free / 180s elevated), same rules as product video. Does not count toward product video caps.
- **No admin pre-approval** before publish. Admin may remove offending media via existing admin media tools (reason required, logged).
- Browse and product detail link producer name → producer profile. Producer group headers on browse show logo (or initials avatar per `docs/ui.md` §3.12) and **trust badge**.

### 5.19 Transaction trust and badges

**Purpose:** Airbnb-style bilateral trust after real transactions, without a public review wall.

**Eligibility:**
- Only when `Order.status = picked_up` (all sale channels: buy_now, auction, queue, trade).
- One rating per **rater per order** (`OrderTrustRating` with `rater_id` = buyer or producer, `ratee_id` = counterparty).
- Rating window opens at `picked_up_ts`; closes at `picked_up_ts + trust_rating_window_days` (default **14**, from `SystemConfig`).

**Double-blind:**
- Each party may submit **score (1–5)** and optional **feedback text** (both directions may include text).
- Neither party sees the other's submission until **both** have submitted **or** the window closes.
- After reveal, each party sees **only their counterparty's score and feedback for that order**. No third party (including admin UI default) sees feedback text unless a future abuse workflow is added.
- Feedback text is **never** shown on profiles, browse, or search.

**Badge (public):**
- `Person.trust_badge_tier`: `new | established | trusted` — shown on **producer profile**, **member profile** (logged-in), **browse** cards, and anywhere producer/member identity appears in lists.
- **Never** show numeric average, star count, or review snippets publicly.
- Badge tiers computed from internal aggregates using **non-voided** `OrderTrustRating` rows where the person is `ratee_id`:
  - **Weighting:** mutual completion (both rated same order) = **1.0** each; one-sided submission still in window at close = **0.5** for that row's contribution to badge math.
  - Orders excluded from badge math when admin voids ratings for fraud (logged `AdminAction`; §9.14).
- **`SystemConfig` defaults (seed §17):** compute `weighted_count` (sum of weights) and `weighted_average` (weighted mean of scores 1–5), then:
  - **`new`:** `weighted_count < trust_badge_established_min_weighted` (default **3**).
  - **`established`:** `weighted_count ≥ trust_badge_established_min_weighted` and `weighted_average ≥ trust_badge_established_min_average` (default **4.0**) and below trusted bar.
  - **`trusted`:** `weighted_count ≥ trust_badge_trusted_min_weighted` (default **10**) and `weighted_average ≥ trust_badge_trusted_min_average` (default **4.5**).
  - `trust_badge_new_max_weighted` (default **2**) — informational cap for UI copy ("new" until enough data); tier logic uses the rules above.
  - Averages stored in `SystemConfig` as tenths (e.g. **40** = 4.0) or decimals per implementation; founder may edit via §17 after launch.
- Tooltip copy (public): explains badge is based on completed transactions on the platform, not individual reviews.

**Member profile visibility:**
- Route `/members/{personId}` uses **opaque `Person.id`** (not a name slug).
- **Requires authenticated member** session; logged-out requests redirect to sign-in.

**Jobs:**
- Daily job recomputes `trust_badge_tier` for persons with new or expired rating activity (§14).

### 5.20 Data model notes

- **No `ProductCapacity`** — dropped; batch creation replaces it.
- **No `Product.lead_time_days`** — dropped. **Batch `lead_time_days`** applies to MTO **offering** rows only (integer ≥ 0 calendar days in producer timezone before earliest member pickup). **`batch` mode** and materialized MTO slices keep `lead_time_days` null; slice `close_ts`/`ready_ts` define fulfillment timing per pickup date.
- **MTO fields (offering only):** `max_units_per_pickup_day` (optional throughput per local pickup date), `max_pickup_days_ahead` (optional horizon override; default from **`SystemConfig.mto_max_pickup_days_ahead`**, seed **60**), `source_offering_batch_id` null on offerings and on all `batch` mode rows. **Roving offering groups:** canonical MTO listing fields on **`BatchCapacityPool`**; **`MtoCapacityGroupDayCap`** replaces per-offering day-cap locks when pool exists. Legacy single-location offerings keep existing `mto_offering_day_cap` behavior until implementation unifies paths.
- **`BatchCapacityPool` / `MtoCapacityGroupDayCap`:** optional 1:1 extension of `creation_event_id`; schema addition in implementation tasks (CMC-169); spec-only until migration approved.
- **Ready now, member-chosen handoff date (Case 3):** when `member_picks_handoff_date = true` on a **batch-mode** capacity group:
  - **`production_quantity` / `available_quantity`** on the pool are **required** (global on-hand cap). Row-level batch counters **null** (pool authoritative), same as roving batch pool today.
  - **`lead_time_days` on the pool** must be **0** (canonical). Eligible pickup dates use **calendar-day** rule: `d >= startOfDay(order_ts, producer TZ)` (no production lead). Stored on pool at create; offering-style batch `lead_time_days` remains null on materialized rows.
  - **`max_pickup_days_ahead`** on the pool — optional; when null, `SystemConfig.mto_max_pickup_days_ahead` (default 60). Defines picker horizon only, not production scheduling.
  - **`max_units_per_pickup_day` on the pool** — **optional**; when **null**, no per-day throttle (only global pool cap). When set, acts as a **fairness throttle** via **`MtoCapacityGroupDayCap`** for that `creation_event_id` — **not** dynamic MTO capacity (pool `production_quantity` still defines total sold-out).
  - **`listing_open_ts` / `listing_close_ts`** — optional listing window on pool; shared **`close_ts`** on anchor / materialized rows derived from listing close pattern as today for batch groups.
  - **Forbidden:** `member_picks_handoff_date = true` when the group contains **`made_to_order`** rows or when `production_quantity` is null (uncapped batch pool).
- **Materialized handoff rows (Case 3):** `Batch` rows with `mode = batch`, `source_offering_batch_id` **null**, pool-backed null row quantities, created or found at order commit for member-selected `pickup_local_date`. Lifecycle, reminders, and producer **mark ready** / **picked_up** unchanged.
- **MTO listing vs slice timing:** offering `open_ts`/`close_ts` = **listing window** (when new orders accepted). Slice `close_ts`/`ready_ts`/`effective_pickup_window` = per chosen pickup date via schedule math.
- **Keyword alerts / product subscriptions:** **offering `open`** (when `open_ts` is reached and status becomes `open`) fires keyword alerts and product subscriptions for that product, same as a dated batch opening. Materialized slices may open on first order for a date; they do not re-fire product subscriptions (one notification per offering open).
- **`Product.batch_size`** → `Product.default_batch_quantity` (nullable; pre-fills batch creation).
- **`Order.skill_wanted_id`** removed; replaced by `OrderSkillWanted` join table (multi-skill).
- **`Order.delivery_address`** removed; address never stored.
- **`SavedAddress`** never existed in v1.15.
- **`Order.payment_honored`** removed (no review system).
- **`Store` entity** — the v1.14 `Store` entity is not present; producer fields live on `Person` (role) and `PickupLocation` / `Product`. No separate store table.
- **`Customer list / regulars`** — deferred to v1.16.
- **`Batch.notes`** — deferred to v1.16; not in v1.15 schema.
- **`FoodFulfillmentKind` enum** — `ready_now`, `made_for_pickup`; nullable on `Product` only when `grouping = food`.
- **Vendor cart tables** — `Cart`, `CartLine`, `VendorCheckoutGroup`, `ProducerCartDiscount`; `Order.checkout_group_id` nullable for auction, queue, legacy single buy-now.
- **Pre-prod food migration:** prefer `prisma migrate reset` + `demo-seed` aligned to `food_fulfillment_kind`; no in-app migration assistant for legacy P10 food rows.

### 5.22 Food fulfillment semantics (food products)

Member- and producer-facing language aligns with mental models; internal `Batch.mode` remains `batch | made_to_order`.

| Member/producer term | `food_fulfillment_kind` | Primary `Batch.mode` | Capacity | Member timing copy |
|----------------------|-------------------------|----------------------|----------|-------------------|
| **Ready now** | `ready_now` | `batch` | (A) Row qty or shared pool **with producer-created handoff rows** (P9 default / P10 roving); (B) shared pool + **`member_picks_handoff_date`** (Case 3) | (A) Pick handoff on M5 row. (B) **"On hand now — choose pickup day at checkout."** Pool sold-out at 0. |
| **Made for pickup** | `made_for_pickup` | `made_to_order` (offering → slices) | Optional `max_units_per_pickup_day` (not required at create); dynamic MTO capacity unchanged | "Made for pickup" section; member chooses **pickup date** at checkout. |
| Livestock / legacy food | `null` | existing behavior | unchanged | Livestock: **Batch** / dates / bids as today. Legacy food: infer badges from `batch.mode` until kind is set. |

**Mapping (internal):** `ready_now` → `batch`, no auction on food (UI). `made_for_pickup` → MTO offering, no auction. Livestock keeps auction on `batch` mode.

**Producer UX:** P7 primary CTAs follow kind ("Add ready-now listing" / "Add made-for-pickup listing"); P9 hides mode radio when kind set; P10 week-of-dated-batches de-emphasized for `made_for_pickup` (not default); roving pool (ready now) and roving MTO shared daily cap (made for pickup) under **Advanced**. **Immutable** batch mode after open unchanged.

- **Case 3 (`member_picks_handoff_date`):** still `ready_now` / `batch` only. Member **pickup date** at checkout = **handoff window**, not production day. **`lead_time_days = 0`** on pool. **`max_units_per_pickup_day`** optional on pool (founder: not required, no default). Distinct from **`made_for_pickup`** — fixed global pool, not dynamic MTO capacity.
- **P9 presets:** default preset remains **Case 1** (single row, next open day). Case 3 is explicit sub-path: **"Buyers choose pickup day (on-hand quantity)."**
- **Strict one style per product:** unchanged — Case 3 listing cannot coexist with open `made_for_pickup` offering on same SKU (UC-SC-146).

**Delivery copy:** Ready now — pickup or delivery when order is ready (Case 3: handoff date = member-chosen window for pickup; delivery arrangement still offline). Made for pickup — pickup or delivery on chosen pickup date.

### 5.23 Vendor cart and checkout groups (Model A)

**Invariant preserved:** one `Order` per (member, producer, batch). A vendor cart checkout with lines on three batches creates **three orders** linked by one **`VendorCheckoutGroup`**.

**Pre-commit `Cart` / `CartLine`:**
- Lines editable: quantity; MTO `pickup_local_date`; roving row change via `batch_id` / offering among same-date siblings.
- No soft reservations; full validation when opening vendor checkout and again at commit.
- **Trade cart** vs **buy-now cart** — separate; mixed sale channels in one checkout **disallowed** v1.
- Active bid on a line's batch → line invalid at checkout (same as M5).

**Commit orchestrator** (single transaction):
1. Lock batches/pools in deterministic order.
2. Insert `VendorCheckoutGroup` with snapshot: `subtotal_cents`, `discount_cents`, `discount_rule_snapshot`, counts, `display_ref`, shared `fulfillment_method`, optional group `delivery_fee_cents` (food F2).
3. For each line: MTO materialize if needed → create `Order` with `checkout_group_id`, `allocated_discount_cents`, duplicated session `member_note` where applicable.
4. Roll back all on any failure. `Idempotency-Key` on checkout POST.

**Threshold discount (`ProducerCartDiscount`):**
- Subtotal = sum of buy-now line extensions in cart (`quantity × unit_price_cents`). Trade-only cart → no discount.
- **Offline settlement** — producer may still use `settled_amount_cents` at handoff. **R1:** after commit, group `discount_cents` snapshot is fixed; per-order edits recompute **Current** subtotal in UI with footnote if threshold intent changed offline.

**Delivery fees:** **Food** lines only in cart → **one** fee per group (`VendorCheckoutGroup.delivery_fee_cents`, max effective fee across lines), attached to one designated child order. **Livestock** cart → fee **per order** (F1). Never mix food + livestock in one vendor cart v1.

**SMS:** When `order_count > 1`, one bundled transactional SMS per party (member + producer) with group ref and link to group view; suppress duplicate per-order order-created SMS.

**Post-commit:** Group view shows **At checkout** snapshot vs **Current** totals after per-order M9/producer edits; orders tagged "Part of cart checkout {displayRef} · {date}".

---

**End of Sections 1–5.**

Sections 6–8 (Producer flows, Member flows, SMS notifications) follow in the next message.
## 6. Producer flows

### 6.1 Become a producer (approval)

1. Member requests producer role from settings.
2. Admin reviews the request in Triage → Producer requests.
3. Admin approves or denies with a required reason. The decision is logged in `AdminAction`.
4. **Approval:** member gains the `producer` role. Welcome email. On next login, the getting-started wizard appears (P1).
5. **Denial:** member receives an email with the reason and a path to appeal (contact the founder). The founder sees the denial in the admin log.
6. **Self-approval:** if the founder is the only admin, they can approve themselves as a producer. Logged in `AdminAction`.
7. **Vendor council (planned for v1.1):** once the community has ≥5 active producers, a vendor council may review applications instead of the single admin. Documented as a v1.1 planned feature; not built in v1.15.

### 6.2 Producer getting-started wizard

Shown on first login as a producer if the producer hasn't completed setup. Skippable; reappears on next login until complete.

**Steps:**
1. **Pickup location** — label (optional), structured address, pickup hours (weekly recurring).
2. **First product** — name, description, grouping (Food/Livestock), size, price and/or trade acceptance, one photo.
3. **First batch** — mode (batch / made_to_order), quantity, close time (explicit or pattern), pickup location. **`batch` mode:** pickup date required. **`made_to_order` (offering):** **lead time (days)** required; pickup date hidden; optional `max_units_per_pickup_day` and `max_pickup_days_ahead`; listing close (not pickup-derived).

After step 3, navigate to producer dashboard with success toast.

The wizard is skippable at any step. If skipped, the wizard state is saved and the wizard reappears on next login until the producer has at least one active product with an open batch.

### 6.3 Create a product

Products are created in two layers, presented as a single form with an expandable "More options" section.

**Layer 1 (core, always visible):**
- Grouping (`food` | `livestock`) — required. Radio.
- Name — required. Max 120 chars.
- Description — optional. Free text.
- Size value + unit — required. Unit from the enum (Food: standard units; Livestock: `each` recommended).
- Price — optional (blank = trade only). Numeric, cents.
- Accept trade — checkbox. Must have at least one of price or accept-trade.
- One photo — optional.

**Layer 2 ("More options," expanded on demand):**
- Additional photos (up to plan cap) and video (1 free / 3 paid, duration cap per tier).
- Delivery settings for this product: override availability, ZIPs, fee (all optional; inherit from producer defaults).
- Default batch quantity — optional; pre-fills batch creation.
- **Food fulfillment kind** — when `grouping = food`, optional at create; **recommended** before first listing. Radio: **Ready now** | **Made for pickup** (maps to `food_fulfillment_kind`). Locked or strongly guided after non-terminal batches exist if switching would violate strict one-style rule. Livestock: field hidden; always null.

**Validation:**
- At least one channel enabled (buy_now via price, auction via product channel, or trade).
- Size value > 0.
- Unit in enum; `other` requires note.
- Livestock grouping: unit recommended `each`; delivery allowed but pickup defaulted.

**Draft vs publish:**
- New products save as **`draft`** by default (not visible to members; no keyword alerts).
- **Publish** sets `status = active` using the same validation as today's create (channels, size, etc.); does not fire keyword alerts (alerts fire when a batch opens).
- **Active product cap (§5.12.1):** publish and create-with-publish are rejected at the API when the producer is at their active limit; draft create remains allowed; explicit **create paused** is allowed at cap for prep listings.
- Producer UI (P4/P6/P7) disables **Publish** until that validation passes (`validateProductPublishable`); when at active cap, **Publish** and **Unpause** are disabled with cap copy (P19/P6). The API still returns 422 with `producer_active_product_cap` on invalid publish. **Save draft** does not apply publish rules.
- Getting-started wizard step 2 **publishes** the first product so step 3 can create a batch.

**Actions after save:**
- **Draft:** navigate to product detail (P7) with guidance to publish, then create a batch.
- **Published** with no batches: prompt: "Product published. Create your first batch to make it available." → P9.
- **Published** with batches: navigate to product detail (P7).

### 6.4 Edit a product

- Same form as creation, pre-populated.
- **Draft products:** **Save draft** updates without publishing; **Publish** activates the listing for browse (keyword alerts fire when a batch opens, not on publish).
- **Active products:** **Save** updates listing; keyword alerts are not tied to product saves.
- **Price locked** if any batch has an open bid (auction). Changing price affects new orders only.
- **Mode locked** — batch mode is immutable after open; product mode is not a field.
- **Pause / unpause:** pausing a product pauses all its batches (blocks new orders, preserves existing orders). Unpausing resumes them. **Unpause** to `active` is blocked at the active product cap (§5.12.1).
- **Delete:** not available from edit. Delete is available from product detail (P7) with strong confirmation. Deleting a product with active batches is blocked; must cancel batches first.

**Duplicate a product:**
- From product detail (P7), **Duplicate product** creates a **new** product in **`draft`** status. The producer is sent to the new product’s edit form (P6).
- **Copied fields:** grouping; name with a disambiguating suffix (`" (copy)"`, truncated to the 120-character name limit if needed); description; size value, unit, and unit note; buy-now / trade / auction channel settings (same enabled flags and buy-now price); delivery availability and per-product delivery overrides; default batch quantity.
- **Not copied:** product id; status (always `draft`); batches and orders; product subscriptions; keyword-alert linkage; trust data; pause state; timestamps; **all media** — no `ProductMedia` rows, no `mediaUploadIds`, and no reuse of source R2 or Mux upload ids. The source product’s gallery is unchanged.
- **Keyword alerts:** none on duplicate (alerts fire when a **batch opens** for a product, not on product create/duplicate). Publishing the duplicate follows normal draft→active rules; alerts still fire only on batch open.
- **Validation:** allowed for any product the producer owns (`draft`, `active`, or `paused`). A source with no enabled channels still produces a valid draft (draft channel rules apply until publish).

### 6.5 Manage batches

**Creating a single batch (P9):**
- Product select (from producer's active products).
- **Food (`grouping = food`):** **Fulfillment style** — **Ready now** | **Made for pickup** (read-only when `food_fulfillment_kind` set); maps to mode as §5.22. Hides internal "Batch / Made to order" radio when kind is set.
- **Livestock / legacy food (`food_fulfillment_kind` null):** Mode radio (Batch / Made to order). Warning: mode cannot be changed after open.
- **Ready now preset (food):** default one row — `open_ts` ≈ now, pickup date = **next eligible day** at location, quantity = `default_batch_quantity`; helper stresses on-hand inventory. **Case 3 sub-path:** pool + `member_picks_handoff_date`; no pickup date at create; horizon + optional per-day cap on pool (§5.3).
- **Made for pickup preset (food):** lead time required; optional max per pickup day; no pickup date at create; de-emphasize P10 week link.
- Quantity — required for `batch` mode; optional for `made_to_order` (safety cap on the offering).
- Pickup location — select from producer's active locations.
- **`batch` mode:** Pickup date — date picker. Pickup hours — inherited from location; override option (`"arrange_directly"` or specific `{start, end}`). Close-time pattern — 24h before pickup (default), 12h before pickup, or explicit. Derived close time shown live (relative to pickup).
- **`made_to_order` (offering):** **Lead time (days)** — required (calendar days in producer timezone). **Max units per pickup day** — optional. **Max pickup days ahead** — optional (blank → `SystemConfig.mto_max_pickup_days_ahead`). **No pickup date** at create. **Listing closes** — explicit datetime or approved pattern relative to listing open (not primary “24h before pickup”). Derived **listing** `close_ts` preview shown live.
- **Ordering opens** — optional datetime for `open_ts`. Blank → batch opens about one minute from creation. When set, must be in the future and before derived `close_ts`.
- Batch notes — v1.16; greyed in v1.15.
- Save → validates, creates batch, navigates to batch management (P11) with success toast.
- **Per-product batch cap (§5.12.1):** rejected when non-terminal batch count is already at limit.

**Creating multiple batches (P10):**
- Applies to **`batch` mode** only (fixed pickup dates per row). **Not** linked as primary path from **made for pickup** food products; optional for **ready now** roving shared pool (**Advanced**).
- **Food legacy** per-row week quantities: retained for backward compat; banner nudges toward made-for-pickup listing when appropriate.
- **Legacy path (default):** single **pickup location**, date range (From / To), frequency (Daily / Weekdays / Specific days), **quantity per batch** — no `BatchCapacityPool`; per-row `production_quantity` / `available_quantity` as today.
- **Roving capacity-group path:** multi-select **pickup locations**, same date range/frequency, **one shared "Total quantity"** for the group; creates N rows (location × date) plus **`BatchCapacityPool`**; one shared **`close_ts`** on all rows; preview header calls out shared cap (e.g. "40 units total across 6 pickups"). Rows become separate buyable entries on product detail — no member location picker at checkout.
- Live preview shows all batches that will be created, each validated individually.
- Batches with derived close in the past (or pickup in the past) show warnings and are skipped on creation.
- **Ordering opens** — same optional field as single creation. When set, the same `open_ts` applies to every batch in the group (validated against each batch's derived close).
- CTA label shows valid count: "Create 6 batches."
- Save → creates valid batches, groups them under a single `creation_event_id`, navigates to batch group management (P12).
- Each preview row counts toward the same per-product batch cap; rows that would exceed the cap are marked invalid and skipped (or entire save fails if none valid).

**Creating MTO offerings (P9) — roving (capacity group):**
- Optional extension: multi-select locations in one flow with **one** shared `max_units_per_pickup_day`, lead time, listing window, and `max_pickup_days_ahead`; creates multiple offering rows + **`BatchCapacityPool`** (canonical MTO fields on pool). Per-location listing windows are **not** supported in v1.
- Single-location offering create unchanged (no pool unless sharing explicitly requested in a future roving flow).

**Managing a batch group (P12):**
- Shows non-archived batches in the group with status and order counts; individual batches open P11.
- When **`BatchCapacityPool`** exists: group header shows shared remaining quantity (e.g. "32 / 40 remaining") beside the **group** badge — **not** repeated on each batch row (rows may show location, date, status, compact "shared pool" hint only).
- **Cancel all** — cancels each batch in `scheduled`, `open`, `closed`, or `ready` (skips already terminal batches); cascade per cancelling rules above; `POST /api/batches/group/{creation_event_id}/cancel`.
- **Delete all** / **Archive all** — same eligibility as single-batch delete and archive (§5.3); **all-or-nothing** across the group. Success navigates to product detail (P7). Mixed groups require per-batch actions on P11.

**Duplicate a batch:**
- From a batch's detail (P11), "Duplicate" copies settings but prompts for a new pickup date (default: same day next week).

**Pausing a batch:**
- Producer can pause any batch. New orders blocked. Existing orders unaffected. If auction is open, auction is cancelled (bids lost, bidders notified).

**Closing a batch early:**
- Producer can close a batch before `close_ts`. Existing orders unaffected; new orders blocked. Bids after close are rejected.

**Cancelling a batch:**
- Producer can cancel any batch. Cascade: orders in `ordered` or `ready` are cancelled; queue entries targeting the batch are cancelled; open bids are cancelled (bidders notified); stock released; all affected members notified.

**Deleting a batch:**
- From batch management (P11). Allowed only with zero orders and status `scheduled`, `open`, or `cancelled`. Confirmation dialog (§3.11). Success → hard delete → return to product detail (P7).

**Archiving a batch:**
- From batch management (P11) when delete is not allowed. Confirmation explains the batch is hidden from producer lists; orders and history remain. Success → sets `archived_at` → return to product detail (P7). Archived batches disappear from P7 batch list and batch groups but remain on orders.

**Marking a batch ready:**
- Producer clicks "Mark ready" (manual action). Sets `ready_actual_ts`. Notifies members with orders. Reminders fire per order at pickup morning.

**Marking picked up:**
- Producer marks individual orders picked up (from order detail, P14) with an optional settled-amount input (radio: "As confirmed" / "Different amount" with numeric input). Sets `picked_up_source = producer`.
- The batch auto-transitions to `picked_up` when all its orders are picked up, or via auto-confirm after `order_auto_confirm_days`.

### 6.6 Manage pickup locations

- List of active and removed locations.
- Add: label, street address, city, state (2-letter), ZIP, notes.
- Edit: changes affect future products; existing batches keep their pickup window snapshot.
- Delete: soft-delete. Blocked if any active batches reference the location.

### 6.7 Manage delivery defaults

- Default availability for new products (checkbox).
- Default ZIP list (tag input, add/remove 5-digit ZIPs).
- Default delivery fee (optional; blank = free).
- Save → defaults apply immediately to products without overrides.

### 6.8 Manage skills wanted

- List of active and removed entries.
- Add: skill (required, short text), description (optional, ≤300 chars).
- Edit: same form.
- Remove: sets `status = removed`. Hidden from browse; preserved for existing orders.
- Adding a new entry triggers keyword alerts for matching members.

### 6.9 Manage bids (auction) per batch

**Create a bid lot:**
- Available only for `batch` mode batches (not `made_to_order`). **Hidden in UI** for `product.grouping = food` (v1); livestock unchanged. UC-SC-29 still rejects MTO; food dated `batch` rows could technically accept API bids but producers should not see create-bid flows on food SKUs.
- Quantity — required, ≤ batch `available_quantity`.
- Reserve price — optional (blank = no reserve).
- Ends at — required, must satisfy `ends_ts + confirm_window_hours ≤ batch.close_ts`.
- Confirm window — default 24h, producer can shorten (min 1h).
- Create → reserves stock from batch, opens bid, members can place bids.

**Cancel a bid:**
- Before close. Reason required. Bids → `lost`. Bidders notified. Stock released.

**View bids (producer):**
- Bid management lists each bid with the bidder's display name; logged-in members can open the bidder's profile (`/members/{personId}`). Member-facing bid surfaces show only the member's own bid context and aggregate amounts (not other bidders' identities).

**After close:**
- No winner → stock released; batch `available_quantity` restored.
- Provisional winner → awaiting confirmation within the window.
- Confirmed → order created; stock committed.
- Not confirmed within window → win lapses; next-highest bidder notified; stock stays reserved.

### 6.10 View orders (producer view)

- Orders list grouped by batch pickup date (Today / Next / Later / Past).
- Filter by status.
- Tap order → order detail (producer view) with buyer first name, contact phone, pickup address, payment preference, note, event timeline.
- Actions: mark picked up (with settled amount), cancel order.

### 6.11 View producer dashboard

At-a-glance operational view:
- **Needs attention** (only shown when present): batches closing today, orders pending, bids ending soon.
- **Today:** today's pickup window and order count.
- **This week:** open batches, batches ready, orders this week, revenue this week (settled amount if set, else confirmed total).
- **Quick actions:** Create batch, Create product, Create batches for the week.

### 6.12 View my plan

- Read-only view of the producer's plan (free or paid).
- Current effective tier, paid-through date.
- Plan comparison (free caps vs. paid caps).
- Renewal prompt if `paid_through_ts` is in the past or within 14 days.
- No self-service signup or payment; admin-managed offline.

### 6.13 Manage producer public profile

- Producer settings → **Public profile**: edit tagline; upload/replace/remove logo and profile video; preview public page.
- Slug auto-suggested from display name; producer may edit slug subject to uniqueness validation.
- Media uses §5.18 caps and pipelines; no admin pre-approval.

## 7. Member flows

### 7.1 Browse

**Grouping filter:** `[All] [Food] [Livestock]` at the top of Home and Browse.

- Default on first visit: Food. Last selection remembered.
- Search scoped to selected grouping. "All" searches both.
- Results in "All" mode show a grouping label on each product card.
- Products sorted by the selected sort option (Soonest pickup / Newest / Price low-high / Price high-low / Most ordered).
- Sort choice remembered per member.

**Product card:**
- Primary image thumbnail (1:1).
- Producer line shows name, optional logo thumbnail, and **trust badge** (member line shows badge on skills/trade surfaces where member identity appears).
- Name, size, price.
- Availability: "Available [date]" (soonest open batch), "Sold out" (all open batches sold out), or "No batches open" (no open batches).
- Delivery label: "Pickup only" / "Delivery available" / "Delivery available — $X.XX" (if fee override).
- Tapping a card → product detail.

**Keyword search:**
- Scoped to selected grouping.
- Debounced client-side filter (v1.15: simple text match; server-side search is v1.16).

**Skills wanted tab** (bottom nav): opens M12.

**Feedback tab** (bottom nav): opens M15.

**Support the community banner** (Home): opens M22 modal.

**Sponsor producers** (Home footer and Browse secondary link): opens the sponsor directory (§7.26).

**Empty states:**
- No products at all: "No products available yet."
- No results in current filter: "No products match your filters." + "Clear filters" link.

### 7.2 View product detail

- Image carousel (plan-capped) + video (poster + tap-to-play).
- Name, description, producer name (link to producer's products).
- Size, price, trade-accepted label.
- Pickup section: city + ZIP (not full address).
- Delivery section:
  - No ZIP set: "Set your ZIP in settings to check delivery. [Update ZIP]"
  - ZIP set, doesn't match: "✗ Pickup only — no delivery to your ZIP [zip]. [Update ZIP]"
  - ZIP set, matches: "✓ Delivery available — $X.XX" (or "Free")
- **Open MTO offering** (`made_to_order`, offering row): **Food:** section title **MADE FOR PICKUP** (replaces "Made to order" for food when `made_for_pickup` or food grouping). Lead time summary, pickup location/hours, optional capped quantity; sticky CTA **Buy now** — earliest eligible date preview. **Add to cart** (vendor cart, after VC-2) when enabled. **Notify me** unchanged.
- **`batch` mode dated batches:** **Food `ready_now`:** section **READY NOW** (when kind set or single-pool semantics). **Case 3** (`member_picks_handoff_date`): single-card pattern (`docs/ui.md` M5); not a long duplicate-dated list for the same pool. **Livestock / legacy:** **AVAILABLE DATES**. Batch list (up to 5, expand/collapse). Sold-out → queue. Capacity pool → shared "N left" on sibling rows (roving / Case 1 — not Case 3 sprawl).
- **Strict one style:** food products should not show both MTO offering and dated batch sections concurrently after migration; API blocks new opposing listings (§5.22).
- **Add to cart** per open row/offering (vendor cart) — same producer, homogeneous grouping cart; implementation after food labels ship.
- No open batches or offerings: "No batches open right now. [Notify me when available]" (creates ProductSubscription).
- "No date works? [Notify me instead]" link below the batch list.
- About producer section: name, description, top 3 skills wanted + "See all" link (opens M12 filtered to producer).
- Sticky CTA: "Buy now — [selected batch date] · [price]" with quantity stepper.

### 7.3 Buy now

- Taps "Buy now." Disabled if the batch's bid has active bids (§5.4). **MTO offering:** checkout uses `offeringBatchId`; no pre-selected dated `batchId` until the server materializes a slice on commit. **Food ready now, Case 3:** checkout uses `pickup_local_date` + server-materialized `batch` row; preorder `batchId` may be anchor id until commit materializes.
- Checkout flow (M6):
  - **MTO offering:** **Pickup date** — default earliest eligible (server); member may choose a later eligible date within horizon (`max_pickup_days_ahead` / system default). Disabled days: before earliest, non-pickup weekdays, cap-full, beyond horizon.
  - **Food ready now, Case 3:** same pickup-date picker; `lead_time_days = 0`; pool and optional day-cap checks at commit (§5.3).
  - Quantity selector (bounded by available quantity).
  - Fulfillment: Pickup or Delivery.
    - If Delivery selected, fee shown next to the radio ("Delivery — $5.00" or "Delivery — Free"). Order total updates live.
    - Delivery eligibility checked against member ZIP and batch's effective ZIP list.
  - Payment preference: Cash / Trade / Either. Trade-only products show Trade only.
  - Note (optional; required for trade).
  - Total display (items + delivery fee).
- Confirm → order created with `sale_channel = buy_now`, `batch_id` set (materialized slice id for MTO), stock and day-cap reserved in one transaction, producer notified.
- Order confirmation screen (M7) shows what happens next. When same-day sibling locations exist in a capacity group, shows **non-blocking warning** per §5.3. After submit, members may switch among same-local-date sibling rows via **order edit** (M9) while `ordered`.
- **Vendor cart checkout (M-checkout):** member reviews all lines for one producer; one `fulfillment_method`, one payment preference, optional note; discount line when threshold met; **confirm** → `VendorCheckoutGroup` + N orders (§5.23). MTO multiple pickup dates in one cart: **allow with warning** (same as product-detail sibling-day warning).

### 7.3a View checkout group

- Member and producer open group detail by `checkout_group_id` / `display_ref`.
- Shows placed date, producer/member name, **At checkout** snapshot (subtotal, discount, delivery fee, line count) and **Current** totals from live child orders.
- Per-order breakdown with status; cancelled orders struck through.
- Child order detail links back: "Part of cart checkout {displayRef} · {placed date}."

### 7.4 Place a bid

- Taps "Place bid" on product detail (or from bid detail screen).
- Enters amount (≥ current high + $1.00, or ≥ reserve if first bid).
- If reserve set and amount below → warning.
- If valid and before `ends_ts` → bid placed. Producer notified if new high bid.
- Bid is binding. Cannot be withdrawn.
- If winning bid at close → SMS with confirmation link. Bid detail shows "Winning."

### 7.5 Confirm bid win

- SMS with link → bid detail screen.
- Chooses Pickup or Delivery (if eligible).
- Confirms within `confirm_window_hours` (default 24h) → order created with `sale_channel = auction`, `winning_bid_id` set, `batch_id` = auction's batch.
- If not confirmed in window → win lapses; next-highest bidder notified; stock stays reserved.
- If someone else outbids them between bid placement and close → bid detail shows "Outbid"; inline rebid form available.

### 7.6 Trade (for a product)

- Taps "Trade" on product detail. Disabled if bid has active bids.
- Places order with `sale_channel = trade`, optional note, chooses fulfillment (pickup or delivery if eligible).
- Producer accepts or declines offline.
- Order detail shows QR codes for both parties if uploaded.

### 7.7 Skills wanted (M12)

- Opens "Skills wanted" from bottom nav.
- Sees all active entries across producers, grouped by producer.
- Each entry shows skill, description, producer name, link to producer's profile.
- Filter by keyword (client-side).
- Select one or more entries from the same producer.
- If one selected, tap "Offer to trade" directly. If multiple from the same producer, "Offer trade with selected skills."
- Tapping "See all" from a product page opens M12 filtered to that producer.

### 7.8 Offer trade flow (M14)

- From one or more skills-wanted entries (same producer).
- Selected skills shown (removable with ×).
- Optional "Add another skill from [producer]" link (opens modal picker of that producer's other skills).
- Note required — describes what the member offers.
- Fulfillment choice (pickup or delivery if eligible).
- Optional "This offer is for: [product]" dropdown (which product the trade is for).
- Submit → order created with `sale_channel = trade`, `OrderSkillWanted` rows (all same producer), `payment_preference = trade`. Order may have zero OrderItems.
- Producer notified by SMS listing all skills.

### 7.9 Join the queue

- From product detail (sold-out batch or "no batches open" state) or from "No date works?" link.
- Taps "Join queue."
- If product has an open batch with availability, queue is not available (order directly).
- If specific date desired: pick date → creates queue entry with `target_date`. `batch_id` set if that date matches an open batch.
- If "next available" desired: creates queue entry without `target_date`.
- Position assigned FIFO per product.
- SMS confirming position.
- Entries roll over between batches; specific-date entries expire after 30 days if no matching batch opens.

### 7.10 Cancel queue entry

- From My activity → Queue tab.
- Leaves the queue → status `cancelled`.
- If already promoted to an order, cancel the order instead.

### 7.11 My activity (M8)

- Tabs: Orders, Bids, Queue.
- **Orders:** Active and Past sections. Each row shows product, producer, quantity, status, pickup date. Tap → order detail.
- **Bids:** Active and Past. Each row shows product, bid amount, current high, status (winning/outbid/won/lost). Tap → bid detail.
- **Queue:** Active entries with position and target date. Tap → queue detail.

### 7.12 Order detail (M9)

- Order status badge (Ordered / Ready / Picked up / Cancelled).
- Items with images.
- Fulfillment:
  - Pickup: full pickup address + "Call when you arrive" note if set. Copy address to clipboard button. Producer phone (tappable).
  - Delivery: "Delivery to buyer in ZIP [zip]. Arrange directly with producer."
- Payment: preference (cash / trade / either / qr). Amount (confirmed total).
- Pay the producer: QR codes with platform name, QR image, handle (if set), copy handle button. Disclaimer.
- Note from buyer (if any).
- Timeline of events.
- Actions:
  - "Edit order" (if `status = ordered` and before batch close): quantity, note; for MTO offering-backed orders also pickup date; for roving MTO groups also same-day pickup location among siblings.
  - "Cancel order" (if `status = ordered` and before batch close).
  - "Confirm receipt" (if `status = ready`).

### 7.13 Bid detail (M11)

- Product name, producer.
- Status badge (Winning / Outbid / Won / Lost / Cancelled).
- Countdown if active.
- Your bid amount.
- Current high bid.
- Lot details (quantity, pickup date, pickup window).
- **When outbid and bid is open:** inline bid form:
  - "Current high: $X.XX" heading.
  - Amount input, min = current high + $1.00.
  - "Place bid" button.
- After placing a bid: screen refreshes in place. Success toast "Bid placed." Form hides if now winning; stays visible if still outbid (race).
- Race condition error: "Someone placed a higher bid. Current high is $X.XX. Try again."
- When auction closed: no bid form. Shows outcome.
- "View auction" link stays for viewing full bid context.

### 7.14 Manage SMS preferences

- Toggle categories:
  - Order updates (locked on — transactional).
  - Bid updates (locked on — transactional).
  - Pickup reminders (toggleable).
  - Keyword alerts (toggleable; 5/day sub-limit).
  - Product subscriptions (toggleable).
  - Marketing (toggleable; future batch openings from favorites).

### 7.15 Manage keyword alerts (M20)

- List of keywords with status (active/paused), match count last 30 days.
- Add new (max 20 keywords per member; configurable).
- Toggle active/paused.
- Delete.
- Tap for match history.

### 7.16 Manage payment QR codes (M21)

- List of uploaded QRs with platform, handle, label.
- Add: select platform, upload image (client-resized), optional label, optional handle (≤100 chars).
- Preview before save.
- Delete (soft-delete).
- Max 10 QRs per person.

### 7.17 Manage ZIP code

- Settings → Profile → ZIP field.
- Optional, 5-digit US format.
- Changing ZIP affects delivery eligibility immediately.

### 7.18 Feedback board (M15)

- List sorted by upvote count, then created_ts descending.
- Filter by status.
- Each item: upvote button + count, title, description snippet, status badge, admin note (if any), date.
- Upvote rate limit: 20/day.
- Tap + New → submit feedback (M16).
- Tap card → inline expand with full description and admin note.

### 7.19 Submit feedback (M16)

- Note above the title field: "This feedback is for platform improvements and feature requests. If you have a question or request for a specific producer, please contact them directly (their contact info is on your order detail)."
- Title required (≤140 chars).
- Description optional.
- Submit → creates Feedback with `status = open`.
- Submitter can edit/delete within 24h while `open`.

### 7.20 Appeal a denied producer application

- If a producer application is denied, the member receives an email with the reason and a link to contact the founder.
- The email includes: the denial reason from the admin log, and instructions to reply to the founder or use the Feedback board.
- No dedicated appeal screen in v1.15; the appeal happens via email or the Feedback board.

### 7.21 View community transparency panel

- Accessible from the public footer or Home banner.
- Shows: last 90 days, application count, approval rate (approved / (approved + denied)), median time-to-decision.
- Does not show individual applicants (privacy).
- Available to all visitors (logged-in or not).

### 7.22 View producer profile (public)

- Route `/producers/{slug}` — **no login required**.
- Shows: display name, tagline, logo or initials, profile video (if set), **trust badge**, active products list, skills wanted summary (logged-in members see full skills per §5.13 rules).

### 7.23 View member profile

- Route `/members/{personId}` — **logged-in members only**.
- Shows: display name, **trust badge** (no private contact info beyond what already appears on orders).

### 7.24 Rate counterparty after transaction

- After `picked_up`, member and producer see a **Rate your experience** prompt on order detail and optionally via SMS deep link (when SMS tasks exist).
- Double-blind flow per §5.19; same for trade orders.
- After reveal, counterparty rating visible only on that order's detail to the two parties.

### 7.25 Report a problem (M27)

- Settings hub → **Report a problem**.
- Form: summary/title (required), description with **steps to reproduce** (required), page URL (optional, pre-filled from current page on the client), optional single screenshot (image only; direct-to-R2 signed upload, client resize to WebP before PUT).
- Submit → `ProblemReport` with `status = open`; thank-you state (no SMS).
- API: `POST /api/problem-reports` (member session required). Optional `screenshotMediaUploadId` must reference a `ready` upload owned by the submitter (`problem_report_screenshot`), not already attached to another report.
- Screenshot upload init: `POST /api/media/uploads/problem-report-screenshot` (member session); complete via existing `POST /api/media/uploads/{id}/complete`.

### 7.26 View sponsor producers directory

- Route `/sponsors` (**logged-in members only**; unauthenticated → sign-in with `callbackUrl=/sponsors`).
- Entry: Home footer link **Sponsor producers**, or Browse secondary link.
- Lists producers with active sponsor visibility (§5.12): display name, tagline, grouping badges (from active products), optional logo, visible **Sponsored** label (not a trust badge), link to `/producers/{slug}`.
- Sort: alphabetical by display name.
- Empty state: no current sponsors; copy references $10/month offline sponsorship for producers and links to Support the community (`/?support=open`).

## 8. SMS notifications

All SMS are outbound only. No inbound commands or reply parsing (except `STOP` / `HELP` / `START` compliance keywords).

### 8.1 Notification taxonomy

**Transactional** (no rate limit; always sent):
- Order created → producer.
- Order accepted / ready / picked up / cancelled → member.
- Bid won (provisional) → member.
- Order `picked_up` (member and producer, when trust ratings enabled) → counterparty optional **rate this order** deep link (§8.2); not blocked by marketing cap.
- Bid lost → member.
- Queue position confirmed → member.
- Queue promoted to order → member.
- Pickup reminder (morning of pickup) → member.
- Batch ready → member.
- Batch cancelled → member.
- Plan expiring soon (T-14) → producer.
- Plan expired → producer.
- Producer application approved/denied → applicant.
- Admin action affecting user (removal, suspension) → user.

**Marketing** (10/day cap per member; digest beyond):
- New batch opens matching keyword → member.
- New skills-wanted matches keyword → member.
- New batch of subscribed product → member.
- Batch opening from favorites (v1.16).

**Keyword sub-limit:** keyword alerts (batch + skills) are capped at 5/day per member within the 10/day marketing cap.

### 8.2 Template list

| Trigger | Recipient | Template |
|---|---|---|
| Order created | Producer | "New order from [member first name] ([channel]): [N items], [pickup/delivery]. [link]" |
| Order updated (`ordered`) | Producer | "Order update from [member first name]: [qty / pickup date / pickup location summary]. [link]" |
| Trade offer from skills-wanted | Producer | "New trade offer from [member] for [skills list]: '[short note]'. [link]" |
| Member joins queue | Member | "You're #N in line for [product]. We'll text you when it's ready. [link]" |
| Queue promoted to order | Member | "Your queue entry was promoted to an order! [product] from [producer], ready [date]. [link]" |
| Batch ready (pickup) | Member | "Your order from [producer] is ready. Pick up at [full pickup address]. Pay by [cash/trade/QR]. [link]" |
| Batch ready (delivery) | Member | "Your order from [producer] is ready for delivery to your ZIP. [Producer] will contact you to arrange. Pay by [cash/trade/QR] at handoff. [link]" |
| Pickup reminder | Member | "Your order from [producer] is ready for pickup today at [pickup window]. [link]" |
| New high bid | Producer | "New bid on [product]: $[amount] from [member]. [link]" |
| Bid closed — provisional winner | Member | "You won the bid for [product] at $[amount]! Confirm within [N]h: [link]" |
| Bid closed — next bidder | Member | "The previous winner didn't confirm. You're the provisional winner for [product] at $[amount]. Confirm within [N]h: [link]" |
| Bid closed — no winner | Producer | "Your bid for [product] ended with no winner. [link]" |
| Buy-now or trade closed an open bid | Producer | "Your bid for [product] was closed by a [Buy Now / Trade] purchase. [link]" |
| Bid cancelled | Active bidders | "The bid for [product] was cancelled. [link]" |
| New batch matches keyword | Member | "New batch in [grouping]: [Product name] from [producer]. Ready [date]. [link]" |
| New skills-wanted matches keyword | Member | "New skill wanted: [skill] from [producer]. [link]" |
| New batch of subscribed product | Member | "New batch of [Product name] from [producer]. Ready [date]. [link]" |
| Keyword digest | Member | "N new items match your keywords: [short list]. [link]" |
| Plan expiring soon (T-14) | Producer | "Your paid plan expires on [date]. Contact admin to renew. [link]" |
| Plan expired | Producer | "Your paid plan has expired. Existing media preserved, but you can't add new media beyond free-plan limits until renewed. [link]" |
| Batch cancelled | Affected members | "The batch for [product] on [date] was cancelled. [link]" |
| Producer application approved | Applicant | "Welcome! Your producer application was approved. [link]" |
| Producer application denied | Applicant | "Your producer application was not approved. Reason: [reason]. Contact the founder to appeal. [link]" |
| Order completed (`picked_up`) | Member and/or producer | "How was your order with [counterparty first name]? Rate your experience (private): [order detail deep link]" — send when order enters `picked_up` if SMS trust prompt enabled; transactional. Optional v1.16 if full SMS phase bundles templates; in-app prompt on M9 is required regardless. |

### 8.3 Compliance

- `STOP` opt-out from marketing SMS. Transactional still sent.
- `HELP` returns contact info and app link.
- `START` re-subscribes.
- A2P 10DLC registration required (US).
- All templates respect quiet hours (default 9pm–8am local time; configurable per member).
- All templates respect the 10/day marketing cap and 5/day keyword sub-limit.

### 8.4 Rate limits

- **Marketing SMS:** 10/day per member.
- **Keyword alert sub-limit:** 5/day per member.
- **Digest:** when over a limit, one SMS lists count + first 3 items + link.
- **OTP:** 5 sends/hour/phone; 10 verification attempts/code (security; see §5.16).

### 8.5 No outbid SMS in v1.15

Members are not notified when they're outbid. They see the outbid state when they check their bid detail or via the app. Outbid SMS is deferred to v1.16.

### 8.6 No SMS for feedback, disputes, or admin actions beyond the ones listed

Feedback has no SMS. **Problem reports** have no SMS. Disputes have no SMS (admin-mediated). Admin actions that affect a user (removal, suspension) do notify the user, but routine admin actions (status changes, config updates) do not.

---

**End of Sections 6–8.**

Sections 9–19 (Admin flows, Payments, Plans, Tech Stack, Background jobs, Screens, Build plan, Configuration, Omissions, Planned future releases) follow in the next message.
## 9. Admin flows

### 9.1 Approve or deny a producer application

1. Admin opens Triage → Producer requests.
2. Sees pending applications with member name and note.
3. Approves or denies with a required reason.
4. `AdminAction` logged.
5. Applicant is notified by email (approval with welcome link, denial with reason and appeal path).
6. On approval, the producer gains the `producer` role and the getting-started wizard appears on next login.

### 9.2 Remove a member or producer

1. Admin opens Users, selects a person, clicks "Remove."
2. Enters required reason.
3. **If removing a member:**
   - Active orders cancelled.
   - Queue entries cancelled.
   - Active bids → `lost`.
   - If they were a provisional bid winner, the win lapses; next-highest bidder notified.
   - Keyword alerts deleted.
   - Product subscriptions deleted.
   - Payment QR codes soft-deleted.
   - Feedback submissions retained; author anonymized ("Removed member").
   - Feedback votes retained.
   - Problem reports retained; submitter reference retained for admin audit (display name shown as "Removed member" on admin list if person removed).
   - Email notice.
4. **If removing a producer:**
   - All their open batches cancelled (cascades per §5.3).
   - Active products paused.
   - Open bids cancelled (bidders notified).
   - Queue entries targeting their products cancelled.
   - Active orders from them cancelled (buyers notified).
   - Pickup locations soft-deleted.
   - Skills-wanted entries soft-deleted.
   - Payment QR codes soft-deleted.
   - Keyword alerts and product subscriptions for their products removed from members' lists (or retained but no longer fire — v1.15: retained but no longer fire).
   - Email notice.
5. `AdminAction` logged.

#### 9.2.1 Revoke producer (admin)

Revokes **only** the `producer` role. The person remains a **member** (and keeps `admin` / `founder` roles if present). This is not account removal (§9.2) and does not demote admins (§9.3).

1. Admin opens Users → user detail (A4); clicks **Revoke producer** when the target has the `producer` role, is not removed, and is **not** the founder.
2. Enters required reason and confirms (same pattern as promote/demote/grant producer).
3. **Producer removal cascade** — same effects as §9.2 item 4 (producer branch): open batches cancelled (§5.3 cascade), products paused, bids cancelled, queue entries cancelled, active orders from them cancelled, pickup locations and skills-wanted soft-deleted, payment QRs soft-deleted, keyword-alert/product-subscription behavior unchanged from full producer remove (retained but no longer fire).
4. `producer` role removed; `member` role retained.
5. `AdminAction` logged (`role_change`, reason documents revoke).
6. Email notice to the person (producer access revoked; member account remains).

**Contrast with related actions**

| Action | Member account | Admin role | Producer role | Cascade |
|--------|----------------|------------|---------------|---------|
| **Remove** (§9.2) | Removed / anonymized | Removed | Removed (if present) | Member + producer cascades |
| **Revoke producer** (this section) | Kept | Unchanged | Removed | Producer cascade only |
| **Demote admin** (§9.3) | Kept | Removed | Unchanged | None |
| **Grant producer** (user detail) | Kept | Unchanged | Granted | None (welcome email) |

### 9.3 Promote or demote an admin

1. Admin opens the member list, selects a target.
2. Promotes or demotes with required reason.
3. `AdminAction` logged.
4. The last remaining admin cannot be demoted.
5. The founder cannot be demoted.
6. Demotion does not remove; a separate Remove action is required.
7. **No two-admin rule.** Denials and removals are single-admin decisions. The admin log and transparency panel provide accountability.

### 9.3.1 Transfer founder role

1. Founder opens Admin → Settings → Transfer founder role.
2. Selects an admin target (must already be an admin).
3. Enters required reason.
4. Confirms via a second confirmation step.
5. Founder role moves; target becomes founder; founder becomes admin.
6. `AdminAction` logged. Email to both parties.

### 9.4 View all orders, batches, bids, queues, and keyword alerts

1. Admin opens "All orders", "All batches", "All bids", "All queues", "Keyword alerts" — read-only views.
2. Full producer pickup addresses visible on any order.
3. Buyer ZIP visible on delivery orders (no street address — never stored).
4. Skills-wanted entries visible (read-only, §9.11).
5. Keyword alerts visible as demand signals.

### 9.5 View the admin log

1. Append-only list of every admin action.
2. Filterable by admin, action type, target, date range.
3. Not editable or deletable.

### 9.6 Cancel a batch (admin override)

1. Admin opens a batch from the admin batches view.
2. Clicks "Cancel batch"; enters required reason.
3. Batch is cancelled per §5.3 cascade (orders cancelled, queue entries cancelled, bids cancelled, stock released).
4. All affected members and the producer notified.
5. `AdminAction` logged.

### 9.7 Remove product media

1. Admin opens a product from the admin products view.
2. Views images and video.
3. Clicks "Remove media" on a specific item; enters required reason.
4. Media removed from the product; `AdminAction` logged.

### 9.8 Remove a payment QR code

1. Admin opens a person's profile.
2. Views their QR codes.
3. Clicks "Remove QR"; enters required reason.
4. QR soft-deleted; `AdminAction` logged.

### 9.9 Manage producer plan

1. Admin opens Subscriptions / plans (`/admin/subscriptions`) or a producer's profile → Plan.
2. Sees stored tier, paid-through date, sponsor-through date, effective tier, `hasElevatedProducerLimits`, **active product count / limit**, optional over-free-limit flag after lapse, and notes.
3. Actions (each requires reason, logged):
   - **Set paid-through date** (default renewal).
   - **Set sponsor-through date** (`POST /api/admin/producer-plans/{producerId}/sponsor-through`; date-only body, end-of-day UTC; offline sponsor month independent of tier).
   - **Set tier to paid** (first-time upgrade).
   - **Set tier to free** (immediate downgrade, rare).
4. Tier and paid-through changes preserve `sponsor_through_ts` unless sponsor-through is explicitly updated.
5. SMS notification to producer on any plan or sponsor-through change. Clearing sponsor-through or allowing paid-through to lapse may trigger **LIFO auto-pause** (§5.12.1) on the next plan check job when elevated limits end.

### 9.10 Edit SystemConfig (founder only)

1. Founder opens Admin → Settings.
2. Edits founder-configurable fields:
   - Home banner text.
   - Support modal enabled + text.
   - Support funding enabled, target, raised-so-far, period label.
   - Invite code required + code.
   - Feedback vote daily limit (default 20).
   - Keyword alert rate limit (default 5/day) + digest threshold.
   - Media caps: free tier (images, videos, duration); paid tier (images, videos, duration).
   - Producer capacity caps: free / elevated active products and non-terminal batches per product (§5.12.1 defaults).
   - MTO default pickup horizon: `mto_max_pickup_days_ahead` (default **60**).
   - Auction confirm window default (24h) and minimum (1h).
   - Minimum bid increment ($1.00).
   - Cart hold duration (30 min).
   - Order auto-confirm days (7).
   - Max QR codes per person (10).
   - Bid collusion thresholds (wins = 3, cancellations = 2).
   - Queue cancel flag thresholds (3 in 30 days).
   - OTP rate limits (5/hour/phone; 10 attempts/code).
3. Saves; changes apply immediately (media caps apply to new uploads only).
4. `AdminAction` logged.

### 9.11 View all skills wanted (admin, read-only)

1. Admin opens "Skills wanted" from admin nav — read-only.
2. Sees all active and removed entries across producers, grouped by producer.
3. Useful as a demand signal.
4. Admin cannot edit or remove skills-wanted entries (producer-owned).

### 9.12 Manage feedback

1. Admin opens "Feedback" from admin nav.
2. Sees all feedback sorted by score descending, filterable by status.
3. Per item:
   - Changes status (`open | planned | in_progress | done | declined`) — reason required.
   - Edits `admin_note` (visible to members).
4. Cannot delete feedback; only mark `declined` with a note.
5. Every change logs `AdminAction`.

### 9.12.1 Manage problem reports

1. Admin opens **Problem reports** from admin nav.
2. Sees private bug reports sorted by `created_ts` descending, filterable by status (`open | investigating | resolved | closed`).
3. Per item:
   - Views submitter identity (for follow-up), description, optional page URL and user agent.
   - Changes status — reason required.
   - Edits internal `admin_note` — reason required (`admin_note` is not shown to members).
4. Cannot delete reports in v1 (audit trail).
5. Every change logs `AdminAction` (`problem_report_moderation`).
6. No SMS to the member on any action.

### 9.13 Manage disputes

1. Admin opens "Disputes" — list of open and resolved disputes.
2. Filters by status.
3. Opens a dispute:
   - Views reporter, counterparty, order refs, free-text note.
   - Actions (each with required reason/note):
     - **Set investigating** — marks as under review.
     - **Resolve** — with resolution note.
     - **Dismiss** — with reason.
     - **Mark no-show** — marks buyer or producer as no-show for the order.
     - **Cancel order** — cancels the referenced order.
4. Resolved disputes cannot be reopened.
5. `AdminAction` logged for every action.

### 9.14 Trust rating abuse and void (no product review wall)

- **No public product reviews** and **no flagged-review queue**. Transaction trust (§5.19) is private bilateral ratings + public badges only.
- **Launch:** admin handles abuse via disputes (§9.13), member removal (§9.2), and **void trust ratings** on an order (below). Nav item **Moderation (A10)** shows a deferred placeholder: "Trust rating abuse workflow not launch-blocking."
- **Void trust ratings (available at launch):** from admin order detail, admin may void one or both `OrderTrustRating` rows for an order with required reason — e.g. fraud, harassment, shill pattern. Voided rows are excluded from badge math; parties may lose visibility of that rating on the order detail. Log `AdminAction` with `target_entity_type = order` or `order_trust_rating`. Triggers badge recompute (UC-S-18).
- **Post-launch (optional):** dedicated trust-abuse queue, member "report rating" flow, and admin browse of feedback text — see §18 (not launch-blocking).

### 9.15 View transparency metrics

1. Admin (and public) opens the transparency panel.
2. Shows last 90 days:
   - Application count.
   - Approval rate (approved / (approved + denied)).
   - Median time-to-decision.
   - Approved / denied / pending counts.
3. Does not show individual applicants.

### 9.16 Triage signals

Triage aggregates open items and signals:
- Producer requests awaiting review.
- Open disputes (sorted by age, oldest first).
- Producers past due on plan.
- Trials ending in next 7 days.
- **Bid collusion flags** (bidder won ≥3 bids from same producer with ≥2 resulting orders cancelled or never picked up).
- **Queue cancel flags** (member joined/cancelled same product's queue ≥3 times in 30 days).
- Aggregation job failures.
- SMS delivery failure rate alerts.

Each item links to the relevant management screen.

## 10. Admin model

### 10.1 Roles are additive
A person can be a member, a producer, an admin, and the founder.

### 10.2 Admin log is the trust mechanism
Every admin action is logged with a required reason. Append-only. Visible to all admins.

### 10.3 Self-approval and self-actions are allowed
Admins can approve their own producer application, bid, buy from producers they approved, and promote themselves (no-op). Every self-action is logged.

### 10.4 The founder role
- First account gets `admin` + `founder`.
- Founder cannot be demoted or self-removed.
- Founder transferable to another admin with reason, logged.
- Only the founder edits `SystemConfig`.

### 10.5 Recovery backup
The founder should have a recovery backup (a second person who knows the recovery procedure). Automated account recovery is a v1.16+ consideration.

### 10.6 Bootstrap rule
First admin seeded with `admin` + `founder`. Last admin cannot be demoted. Founder cannot be demoted.

### 10.7 Vendor council (planned for v1.1)
Once the community has ≥5 active producers, a vendor council may review producer applications and producer removals. Council decisions are logged with `actor_type = "council"`. Admin retains emergency veto with logged reason. Not built in v1.15; documented for the roadmap.

## 11. Payments and trade (offline)

### 11.1 Sale channels and pricing
- **Buy now:** `buy_now.price_cents` (required if channel enabled).
- **Bid (internal `Auction`):** `auction.reserve_cents` (optional). Lot quantity ≥ 1. Whole-lot bids.
- **Trade:** no pricing; member's offer described in the order note.

**Coexistence:** if a bid is open and has active bids, buy-now and trade are unavailable for that batch.

### 11.2 Delivery fee
- Producer-level default (`ProducerDeliveryConfig.delivery_fee_cents`).
- Per-product override (`Product.delivery_fee_cents_override`).
- Effective fee = `override ?? producer default`.
- **Order fee = max of effective fees across items.**
- Applied per order when fulfillment = delivery.
- Shown at checkout next to the Delivery radio ("Delivery — $5.00" or "Delivery — Free").
- Paid at handoff.

### 11.3 Payment preference
Each order has `payment_preference ∈ cash | trade | either | qr`. Auction wins default to `cash`. Trade orders use `trade`. Buy-now reflects the buyer's choice.

### 11.4 Trade notes
Member describes their trade in the order note. Producer reads and responds offline.

### 11.5 Bids are in dollars
Bids are `amount_cents`. Winning bid becomes the order's agreed price. Payment happens offline per the payment preference.

### 11.6 Payment QR codes
- Platform does not process or verify payments.
- QR codes are user-uploaded images; handle (optional) is text.
- Shown on order detail and Support modal. Not on product pages.
- Disclaimer everywhere.
- Admin can remove with reason.

### 11.7 Skills wanted trades
- Order references one or more `OrderSkillWanted` rows (same producer).
- No specific product may be attached (order may have zero OrderItems).
- No automated matching or escrow.
- At least one skills-wanted entry required.

### 11.8 Settled amount
- `Order.settled_amount_cents` (nullable) records what was actually settled offline.
- Set by producer at pickup: "As confirmed" (null) or "Different amount" (producer enters amount + optional note).
- Producer revenue reporting uses settled amount if set, else confirmed total.
- **Not visible to the member.** Admin can see it.

### 11.9 Delivery — no address storage
- Platform stores buyer ZIP only.
- Full address exchanged offline between buyer and producer.
- Admin sees buyer ZIP on delivery orders, not street address.

### 11.10 No commission
The platform takes no commission.

## 12. Producer plans

### 12.1 Membership is free
No membership fee. All members can browse, buy, bid, trade, queue, set keyword alerts, submit feedback, and set a ZIP without payment.

### 12.2 Producer plans
- Free tier: default limits for media (§5.8), active products (**10** default), and non-terminal batches per product (**5** default).
- **Elevated limits** while `hasElevatedProducerLimits` (paid-through current **or** sponsor-through current): higher media caps, **50** active products default, **10** non-terminal batches per product default (§5.12.1).
- Admin-managed offline (no Stripe, no automated billing).
- Effective tier computed from `tier` and `paid_through_ts`; optional `sponsor_through_ts` for sponsor directory visibility per §5.12.
- Expiry is automatic; existing media preserved; **LIFO pause** of excess active products when elevated limits lapse (not at initial cap ship).
- Producer sees "My plan" (P19) in settings; no self-service.

### 12.3 Producer plan fees are the primary revenue
- Paid producer plans are the only "pay to use" feature.
- Donations (Support modal) are voluntary and supplement the founder's costs.
- Membership is free.

### 12.4 Suggested economics
- Producer paid plan: **$10–$20/month** suggested.
- At 10 paid producers × $15/month = **$150/month** from plans.
- System costs: ~$40–$60/month base (plus media/SMS usage).
- Break-even: ~4–6 paid producers.
- Donations via Support modal supplement and cover the management stipend.

## 13. Tech stack

| Layer | Choice |
|---|---|
| Frontend | Next.js (App Router, TypeScript, Tailwind CSS) |
| Backend | Next.js route handlers |
| Database | PostgreSQL (Neon or Supabase) |
| ORM | Prisma |
| Auth | NextAuth (email + password) |
| SMS | Twilio (A2P 10DLC) |
| Hosting | Vercel + managed Postgres |
| Image storage | Cloudflare R2 |
| Image processing | Sharp (server) + client-side Canvas resize |
| Video | Mux (`@mux/upchunk`; HLS delivery; poster) |

**No geocoding. No Redis. No queue service. No Stripe.**

### 13.1 Tech Stack Rationale

The stack was chosen for **a solo founder building a small community app**, prioritizing low operational overhead, simple deployment, and a short path from idea to working software.

**Next.js (App Router, TypeScript, Tailwind CSS)** — one codebase for buyer, producer, and admin surfaces. App Router reduces client JavaScript for mobile users on slower connections. Tailwind makes mobile-first styling fast.

**PostgreSQL (Neon or Supabase)** — relational, transactional data with ACID guarantees. JSONB for semi-structured fields (ZIP lists, pickup hours, snapshots). Managed hosting removes ops burden.

**Prisma** — declarative schema as a single source of truth, generated type-safe client, mature tooling and documentation. Less forgiving than writing raw SQL, which is good when an AI agent is implementing most of the code.

**NextAuth** — standard auth for Next.js. Rolling your own is a mistake; NextAuth is free, self-hosted, and mature.

**Vercel + Cloudflare R2** — zero-config deployment for Next.js; R2 has zero egress fees so product photos don't incur bandwidth bills.

**Mux** — managed video with duration-based pricing. The duration caps (60s free / 180s paid) are the cost control, not file size.

**Twilio** — mature SMS API with the best A2P 10DLC registration documentation.

**Deliberately omitted:** Redis/queue (background jobs are simple and infrequent; Vercel Cron handles them), Stripe (payments are offline by design; avoids PCI scope).

**Guiding principle:** every choice favors one person being able to build, deploy, and operate this without a dedicated DevOps engineer.

## 14. Background jobs

| Job | Interval | Purpose |
|---|---|---|
| Batch open | Every minute | Transition `scheduled` batches to `open` at `open_ts`; fire keyword alerts and product subscription notifications |
| Batch close | Every minute | Transition `open` batches to `closed` at `close_ts` |
| Bid close | Every minute | Close open bids at `ends_ts`; determine winner, notify provisional winner or no-winner |
| Bid winner confirmation expiry | Every 5 minutes | Lapse unconfirmed provisional winners after `confirm_window_hours`; notify next bidder |
| Pickup reminder | Daily, 8am per batch's timezone | Send pickup reminders on the morning of each batch's pickup window start |
| Order auto-confirm | Daily | Auto-confirm orders past `order_auto_confirm_days` after batch `ready_actual_ts` if neither party acted; set `picked_up_source = auto` |
| Queue expiry | Daily | Expire specific-date queue entries with no matching batch after 30 days; notify member |
| Keyword alert rate-limit reset | Daily, midnight | Reset per-member daily keyword alert counters |
| Media orphan cleanup | Daily | Delete `MediaUpload` rows not attached within 24h |
| Producer plan expiry check | Daily, midnight | Recompute effective tier; run **producer cap LIFO auto-pause** when elevated limits lapse (§5.12.1); send "plan expired" and "plan expiring soon" (T-14) SMS |
| Bid collusion + queue cancel flag computation | Daily | Compute flags for Triage |
| Trust badge recompute | Daily | Recompute `Person.trust_badge_tier` from `OrderTrustRating` rows |

Video transcoding is handled asynchronously by Mux.

## 15. Screens (summary)

Full UI specification is in `docs/ui.md`.

**Member screens (M1–M22):** sign up, sign in, Home, Browse, product detail, checkout, order confirmation, My activity, order detail, queue detail, bid detail, skills wanted browse, skill entry detail, offer trade, feedback board, submit feedback, settings hub, settings screens (profile, SMS, keyword alerts, payment QR codes, ZIP), Support the community modal.

**Producer screens (P1–P21):** getting started wizard, dashboard, products list, product creation (Layer 1 and Layer 2), product edit, product detail, batches list, batch creation single, batch creation multi, batch management, batch group management, orders list, order detail, settings hub, pickup locations, pickup location edit, delivery defaults, my plan, skills wanted management, bid management per batch.

**Admin screens (A1–A22):** sign in, Triage, users list, user detail, products, batches, orders, order detail, bids, moderation, disputes, dispute detail, feedback, subscriptions/plans, media, keyword alerts, skills wanted, audit log, system config, transparency panel, founder transfer.

## 16. Build plan

Roughly **9–12 weeks part-time** with AI assistance.

| Phase | Deliverable | Est. |
|---|---|---|
| 1 | Auth + Person/Role model + app shell + `SystemConfig` seed + seed founder | 1 wk |
| 2 | Pickup locations (with recurring hours) + producer getting-started wizard + product model (Layer 1 and 2 + grouping + media pipeline) + delivery defaults + product detail (member view, batch list) | 2.5 wks |
| 3 | Batch refactor: `Batch` entity, batch creation (single + multi), batch management, batch lifecycle jobs (open, close, ready) + hybrid pickup windows + stock reservation | 2 wks |
| 4 | Order model (per batch) + checkout flow + settled amount + buyer receipt confirmation + order detail (member + producer + admin) | 1.5 wks |
| 5 | Bid system (internal `Auction`): lot bid creation, bidding, close jobs, confirm window, rebid form, bid detail | 1.5 wks |
| 6 | Queue system: join, targeting, promotion, expiry + trade flows (product-level + multi-skill) | 1 wk |
| 7 | SMS: notification taxonomy, all templates, rate limits, digest, compliance + A2P 10DLC + keyword alerts + product subscriptions + OTP rate limits | 1 wk |
| 8 | Admin: Triage (with signals), user management, producer approval, batch/order/bid management, feedback, disputes, plans, media, QR removal, audit log, transparency panel, `SystemConfig`, founder transfer | 1.5 wks |
| 9 | Feedback board + Support modal (with funding goal) + payment QR codes (with handle) + skills wanted + member settings + anti-gaming flags | 1 wk |
| 10 | Polish, mobile testing, accessibility, launch | 1 wk |

## 17. Configuration surface

**Founder-editable (Admin → Settings):**
- Home banner text
- Support modal enabled + text
- Support funding enabled, target, raised-so-far, period label
- Invite code required + code
- Feedback vote daily limit (20)
- Keyword alert rate limit (5) + digest threshold (5)
- Media caps: free tier (images, videos, duration); paid tier (images, videos, duration)
- Producer capacity: free / elevated max active products (defaults **10** / **50**); free / elevated max non-terminal batches per product (defaults **5** / **10**)
- Auction confirm window default (24h) + minimum (1h)
- Minimum bid increment ($1.00)
- Cart hold duration (30 min)
- Order auto-confirm days (7)
- Max QR codes per person (10)
- Bid collusion thresholds (wins = 3, cancellations = 2)
- Queue cancel flag thresholds (3 in 30 days)
- OTP rate limits (5/hour/phone; 10 attempts/code)
- Trust rating window (`trust_rating_window_days`, default **14**)
- MTO eligible-date horizon (`mto_max_pickup_days_ahead`, default **60** calendar days from earliest eligible pickup when offering `max_pickup_days_ahead` is null)
- Trust badge thresholds (seed defaults; founder-editable):
  - `trust_badge_established_min_weighted` — min weighted rating count for **established**, default **3**
  - `trust_badge_trusted_min_weighted` — min weighted count for **trusted**, default **10**
  - `trust_badge_established_min_average` — min weighted mean score, default **4.0** (store as tenths **40** or decimal per implementation)
  - `trust_badge_trusted_min_average` — default **4.5** (tenths **45**)
  - `trust_badge_new_max_weighted` — default **2** (UX hint for "new" badge copy)

**Environment-level (not UI-editable):**
- SMS / R2 / Mux / Postgres credentials
- `home_country` (US)
- Job intervals

**Producer-level (data, in-app):**
- Pickup locations (with hours)
- Delivery defaults (availability, ZIPs, fee)
- Per-product overrides (ZIPs, fee)
- Sale channels and pricing
- Media (plan-capped)
- Payment QR codes (with handle)
- Skills wanted entries

**Member-level (data, in-app):**
- SMS opt-in
- Keyword alerts
- Product subscriptions
- Payment QR codes (with handle)
- Profile fields
- ZIP code
- Feedback submissions and votes

**Hardcoded (not configurable):**
- Batch mode immutability after open
- Bid/ buy-now coexistence rules
- Bid withdrawal disallowed
- `ends_ts` as bid cutoff
- Founder cannot be demoted
- Last admin cannot be demoted
- Removal effects
- Producer plan expiry automatic
- Payment QRs not verified
- No commission
- No automated skill matching
- Delivery fee aggregation = max across items
- No address storage
- No checkout address entry
- Feedback up-only, anonymous, 24h edit window, members-only
- Trade orders must reference at least one skills-wanted entry
- Trade orders scoped to one producer
- Skills wanted keyword alerts fire only on producer-created entries
- No public bid reliability metric

## 18. What this design intentionally omits

- Online payments, Stripe, commission tracking
- Membership fee (free)
- Self-service producer plan signup or payment
- Multi-store
- Anti-snipe bid extension
- Outbid SMS notifications
- Keyword matching on product description
- Waitlist re-confirmation, reminder cadences, expiry (queue has its own expiry)
- Metrics/analytics/CSV exports beyond dashboard basics
- SMS commands and reply parsing
- AI features
- Two-admin co-approval rule
- Automated account recovery
- Report/flag button (feedback board serves this role)
- QR code verification
- Donation tracking/receipts (funding raised-so-far is manual)
- Popup/dialog fundraising
- Pre-publication media moderation
- Geocoding / computed delivery distance
- Real-time delivery tracking
- Mixed fulfillment
- Scheduled downgrade concept
- Per-product delivery fee override (done: per-product override is supported; but no per-item fee splitting — order fee = max)
- Automated skill matching
- Skill taxonomy, verification, ratings
- Escrow or trade completion tracking
- Public reviews (removed in v1.15)
- In-app notifications (SMS-only)
- "Recommended" sort (deferred until recommendations engine)
- "Other" product grouping (deferred)
- Public bid reliability metric (internal flags only)
- Device/IP logging for collusion detection (v1.16+)
- General discount **evaluation engine**, coupons, and item-pair promos (vendor cart **threshold display** is in scope — §5.23)
- Featured placement (v1.16)
- Audit log retention policy (kept indefinitely in v1)

## 19. Planned future releases

### v1.16

- **`BatchSchedule`** — recurring automatic batch creation (producers set a schedule once; system creates batches).
- **Batch-wide notes** — producer announces to all members of a batch (e.g., "this week's butter is salted").
- **Manual order adjustments** — producer proposes quantity change → member approves → order updates.
- **Pickup slots** — within a batch's pickup window, members sign up for specific 30-min slots.
- **Print-friendly pickup list** — printable view of orders for pickup day.
- **Scheduled SMS time** — producer schedules when the "batch ready" SMS fires.
- **Customer list / regulars** — producer sees first name, last order date, order count (no contact info).
- **`BatchSubscription`** — precise "notify me when this batch opens" (complements `ProductSubscription`).
- **Order history re-order** — re-order creates a new order if a batch is open, else a product subscription.
- **Saved producer favorites** — members star producers; home page surfaces new batches first.
- **"What's coming" view** — upcoming scheduled batches with open dates.
- **Member-to-producer contact form** — structured contact form (email only; no SMS).
- **Order status timeline UI** — richer UI over `OrderEvent`.
- **ZIP badge on home** — prominent one-tap edit.
- **Featured placement** — producer pays a fee (admin-marked offline) to feature a product on the home page, targeted by ZIP and/or keyword match. Auto-expires; admin can extend/cancel with reason. Metrics: impressions, clicks. `SystemConfig` gains `max_active_featured_placements`, `featured_placement_fee_cents`, `featured_placement_max_duration_days`. Admin actions: `create_featured_placement`, `extend_featured_placement`, `cancel_featured_placement`.
- **Outbid SMS** — notify members when they're outbid.
- **Device/IP logging** — for collusion detection.
- **Transaction trust** — shipped in v1.16 (§5.19); product-level public reviews remain out of scope.
- **Moderation queue** — optional future abuse workflow for trust ratings (not launch-blocking).
- **Recommendations engine** — introduces the "Recommended" sort option as a new addition alongside existing sorts.
- **Multi-batch bulk edit** — edit shared fields across a batch group.
- **Automated account recovery.**
- **Vendor council** (v1.1 per §10.7).
- **"Other" product grouping** — if community demand via Feedback.

### v1.17 (approved 2026-12-29)

- **Food fulfillment** — Ready now / Made for pickup UX, `food_fulfillment_kind`, strict one-style enforcement, food bid UI hidden (§5.22).
- **Vendor cart (Model A)** — `Cart`, `CartLine`, `VendorCheckoutGroup`, homogeneous grouping, bundled SMS, checkout group UI (§5.23).
- **Producer cart threshold discount** — single rule per producer; display + snapshot at commit; offline settlement.

### v1.17+

- **Roving pickup — member row switch (optional):** while `order.status = ordered` and batch not `ready`, allow member to change pickup to another **same local calendar date** batch row in the same **capacity group**, re-locking group pool only (no extra stock). Blocked after `ready`; cancel-only path remains in v1.
- **Discount promotions (extended)** — quantity thresholds ("buy 5, save 10%"), item pairing, coupon codes, stacking rules, and automatic re-evaluation (beyond vendor-cart threshold **display** shipped in v1.17).
- **Food auctions at API layer** — optional `grouping === food` reject on bid creation if product policy tightens.
- **Mixed buy-now + trade** in one vendor checkout.
- **Mixed food + livestock** in one vendor cart (separate carts required in v1.17).
- **Multi-winner bids** — multiple winners per lot, clearing at a uniform price.
- **CSA shares** — seasonal share subscriptions.
- **Producer-to-producer trades.**
- **Member-to-member barter.**
- **Community board** — members post "looking for" / "have extra" (moderated).
- **Delivery tracking** — simple out-for-delivery status.
- **Push notifications** — via PWA.
- **Tax/record CSV export** — producer exports orders for bookkeeping.
- **2FA for producers.**
- **Substitution/swap flow** — for out-of-stock items.
- **Bulk pricing tiers.**
- **Household/group orders.**
- **Preferred pickup person.**
- **Notify on producer availability.**
- **Purchase history summary.**

---

**Document status: v1.17 — APPROVED for build (approved 2026-12-29 — food fulfillment + vendor cart deltas merged from founder-approved Library specs). Prior v1.16 baseline (2026-11-19; amended through 2026-12-21 CMC-169) unchanged for livestock, auction engine, and order-per-batch lifecycle.**

Sections 1–19 complete. This document is the source of truth for system behavior. Changes require approval and version increment.

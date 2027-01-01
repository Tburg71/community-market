# Use Case Inventory — Community Food Cooperative v1.17

**Version:** 1.2
**Source spec:** Design Brief v1.17
**Document structure:**
- **Part 1 (this message):** Actor use cases — what members, producers, admins, and the system do.
- **Part 2a (next message):** System constraint use cases — data integrity, state transitions, business logic, validation.
- **Part 2b (following message):** System constraint use cases — authorization, concurrency, rate limit, time-based.

Every use case ID is stable and should be referenced from task tickets, test cases, PR descriptions, and change logs.

---

## Part 1: Actor Use Cases

## Traceability table

| ID | Actor | Category | Title | Spec sections | Status |
|---|---|---|---|---|---|
| UC-B-01 | Member | Account | Sign up as member | §2, §7.17, §13 | Approved |
| UC-B-02 | Member | Account | Log in | §13 | Approved |
| UC-B-03 | Member | Browse | Browse products (with grouping filter and sort) | §7.1, §5.1 | Approved |
| UC-B-04 | Member | Browse | View product detail (batch list, delivery, media) | §7.2, §5.6, §5.9–5.11 | Approved |
| UC-B-05 | Member | Buy now | Buy product (pickup or delivery) | §7.3, §5.11, §11.2 | Approved |
| UC-B-06 | Member | Bid | Place a bid on a bid lot | §7.4, §5.4, §11.5 | Approved |
| UC-B-07 | Member | Bid | Rebid after being outbid (inline form) | §7.13 | Approved |
| UC-B-08 | Member | Bid | Confirm bid win | §7.5, §5.4 | Approved |
| UC-B-09 | Member | Trade | Place a product trade offer | §7.6, §11.4 | Approved |
| UC-B-10 | Member | Queue | Join the queue | §7.9, §5.5 | Approved |
| UC-B-11 | Member | Queue | Cancel a queue entry | §7.10 | Approved |
| UC-B-12 | Member | Orders | View my activity | §7.11 | Approved |
| UC-B-13 | Member | Orders | View order detail (address, QR, handle, settled amount context) | §7.12, §5.9, §11.8 | Approved |
| UC-B-14 | Member | Orders | Cancel an order | §7.12 | Approved |
| UC-B-43 | Member | Orders | Edit an order while ordered | §5.3, §7.12 | Approved |
| UC-B-15 | Member | Orders | Confirm receipt of order | §7.12, §5.16 | Approved |
| UC-B-16 | Member | Orders | Copy pickup address | §7.12 | Approved |
| UC-B-17 | Member | Orders | Copy payment handle | §7.12, §5.9 | Approved |
| UC-B-18 | Member | Preferences | Manage SMS preferences | §7.14 | Approved |
| UC-B-19 | Member | Alerts | Add a keyword alert | §7.15, §5.6 | Approved |
| UC-B-20 | Member | Alerts | Pause or delete a keyword alert | §7.15 | Approved |
| UC-B-21 | Member | Alerts | View keyword match history | §7.15 | Approved |
| UC-B-22 | Member | Subscriptions | Subscribe to a product ("Notify me") | §7.2, §5.6 | Approved |
| UC-B-23 | Member | Subscriptions | Unsubscribe from a product | §7.2 | Approved |
| UC-B-24 | Member | Producer | Request producer role | §6.1, §9.1 | Approved |
| UC-B-25 | Member | Payment | Upload a payment QR code (with handle) | §7.16, §5.9 | Approved |
| UC-B-26 | Member | Payment | Remove a payment QR code | §7.16 | Approved |
| UC-B-27 | Any visitor | Support | Support the community (donation) | §7.11 (previous), §11.6 | Approved |
| UC-B-28 | Member | Skills | Browse skills wanted | §7.7, §5.13 | Approved |
| UC-B-29 | Member | Skills | Offer trade (one or more skills) | §7.8, §5.13 | Approved |
| UC-B-30 | Member | Feedback | Submit a feedback suggestion | §7.19, §5.14 | Approved |
| UC-B-31 | Member | Feedback | Upvote or remove vote | §7.18, §5.14 | Approved |
| UC-B-32 | Member | Feedback | Edit or delete own feedback | §7.18, §5.14 | Approved |
| UC-B-33 | Member | Feedback | Browse feedback | §7.18 | Approved |
| UC-B-34 | Member | Profile | Manage my ZIP code | §7.17, §5.11 | Approved |
| UC-B-35 | Member | Appeal | Appeal a denied producer application | §7.20 | Approved |
| UC-B-36 | Any visitor | Transparency | View community transparency panel | §7.21, §9.15 | Approved |
| UC-B-37 | Any visitor | Profile | View producer public profile | §7.22, §5.18 | Approved |
| UC-B-38 | Member | Profile | View member profile | §7.23, §5.19 | Approved |
| UC-B-39 | Member | Trust | Rate producer after transaction | §7.24, §5.19 | Approved |
| UC-B-40 | Member | Support | Report a problem (bug) | §7.25, §5.21 | Approved |
| UC-B-41 | Member | Buy now | Select MTO pickup date at checkout | §7.3, §5.3 | Approved |
| UC-B-42 | Member | Browse | View MTO offering on product detail | §7.2, §5.3 | Approved |
| UC-B-04c | Member | Browse | View ready-now choose-date-at-checkout listing | §7.2, `docs/ui.md` M5 | Approved |
| UC-B-05c | Member | Buy now | Buy ready-now on-hand with checkout handoff date | §7.3, §5.3, §11.2 | Approved |
| UC-B-44 | Member | Cart | Manage vendor cart lines | §5.23, §7.2 | Approved |
| UC-B-45 | Member | Cart | Vendor checkout (checkout group + N orders) | §5.23, §7.3 | Approved |
| UC-B-46 | Member | Orders | View checkout group | §7.3a, §5.23 | Approved |
| UC-P-01 | Producer | Setup | Complete getting-started wizard | §6.2 | Approved |
| UC-P-02 | Producer | Products | Create a product (Layer 1 + Layer 2) | §6.3, §5.8, §5.11 | Approved |
| UC-P-03 | Producer | Products | Edit or pause a product | §6.4 | Approved |
| UC-P-04 | Producer | Media | Manage product photos and video | §5.8 | Approved |
| UC-P-27 | Producer | Products | Duplicate a product | §6.4 | Approved |
| UC-P-28 | Producer | Products | Stay within active product capacity limit | §5.12.1, §6.3, §6.4 | Approved |
| UC-P-29 | Producer | Batches | Stay within per-product batch capacity limit | §5.12.1, §6.5 | Approved |
| UC-P-05 | Producer | Batches | Create a single batch | §6.5, §5.3, §5.22 | Approved |
| UC-P-05c | Producer | Batches | Create ready-now listing (member chooses handoff date) | §6.5, §5.3, §5.22 | Approved |
| UC-P-30 | Producer | Products | Set food fulfillment kind on product | §5.22, §6.3 | Approved |
| UC-P-31 | Producer | Settings | Configure cart threshold discount | §5.23 | Approved |
| UC-P-06 | Producer | Batches | Create multiple batches (week or two) | §6.5, §5.3 | Approved |
| UC-P-06b | Producer | Batches | Create roving capacity group (multi-location shared cap) | §6.5, §5.3 | Approved |
| UC-P-07 | Producer | Batches | Duplicate a batch | §6.5 | Approved |
| UC-P-08 | Producer | Batches | Pause, close early, cancel a batch | §6.5, §5.3 | Approved |
| UC-P-09 | Producer | Batches | Mark a batch ready | §6.5 | Approved |
| UC-P-10 | Producer | Batches | Manage batch group | §6.5 | Approved |
| UC-P-11 | Producer | Pickup | Manage pickup locations | §6.6, §5.10 | Approved |
| UC-P-12 | Producer | Delivery | Manage delivery defaults | §6.7, §5.11 | Approved |
| UC-P-13 | Producer | Skills | Manage skills wanted | §6.8, §5.13 | Approved |
| UC-P-14 | Producer | Bids | Create a bid lot on a batch | §6.9, §5.4 | Approved |
| UC-P-15 | Producer | Bids | Cancel a bid | §6.9, §5.4 | Approved |
| UC-P-16 | Producer | Bids | View bid status and bids | §6.9 | Approved |
| UC-P-17 | Producer | Orders | View orders (grouped by batch date) | §6.10 | Approved |
| UC-P-18 | Producer | Orders | View order detail (producer view) | §6.10, §11.8 | Approved |
| UC-P-19 | Producer | Orders | Mark order picked up (with settled amount) | §6.5, §11.8 | Approved |
| UC-P-20 | Producer | Orders | Edit settled amount after pickup | §11.8 | Approved |
| UC-P-21 | Producer | Orders | Cancel an order | §6.10 | Approved |
| UC-P-22 | Producer | Dashboard | View producer dashboard | §6.11 | Approved |
| UC-P-23 | Producer | Plan | View my plan | §6.12, §12.2 | Approved |
| UC-P-24 | Producer | Profile | Manage public profile branding | §6.13, §5.18 | Approved |
| UC-P-25 | Producer | Trust | Rate buyer after transaction | §7.24, §5.19 | Approved |
| UC-P-26 | Producer | Batches | Delete or archive a batch | §5.3, §6.5 | Approved |
| UC-A-01 | Admin | Auth | Admin sign in | §10, §13 | Approved |
| UC-A-02 | Admin | Triage | Review Triage (open items + signals) | §9.16 | Approved |
| UC-A-03 | Admin | Producers | Approve or deny a producer application | §9.1, §6.1 | Approved |
| UC-A-04 | Admin | Members | Remove a member or producer | §9.2 | Approved |
| UC-A-21 | Admin | Producers | Revoke producer access | §9.2.1 | Approved |
| UC-A-05 | Admin | Admins | Promote or demote an admin | §9.3, §10.6 | Approved |
| UC-A-06 | Founder | Admins | Transfer founder role | §9.3.1, §10.4 | Approved |
| UC-A-07 | Admin | Visibility | View all orders, batches, bids, queues, keyword alerts | §9.4 | Approved |
| UC-A-08 | Admin | Log | View the admin log | §9.5 | Approved |
| UC-A-09 | Admin | Batches | Cancel a batch (admin override) | §9.6, §5.3 | Approved |
| UC-A-10 | Admin | Media | Remove product media | §9.7, §5.8 | Approved |
| UC-A-11 | Admin | Payment | Remove a payment QR code | §9.8, §5.9 | Approved |
| UC-A-12 | Admin | Plans | Manage producer plan | §9.9, §5.12 | Approved |
| UC-A-13 | Founder | Config | Edit SystemConfig | §9.10, §17 | Approved |
| UC-A-14 | Admin | Skills | View all skills wanted | §9.11, §5.13 | Approved |
| UC-A-15 | Admin | Feedback | Manage feedback | §9.12, §5.14 | Approved |
| UC-A-16 | Admin | Disputes | Manage a dispute | §9.13 | Approved |
| UC-A-17 | Admin | Trust | Trust rating abuse queue (deferred) | §9.14, §18 | Deferred |
| UC-A-18 | Admin | Transparency | View transparency metrics | §9.15 | Approved |
| UC-A-19 | Admin | Triage | Review bid collusion and queue cancel flags | §9.16, §5.16 | Approved |
| UC-A-20 | Admin | Trust | Void order trust ratings (fraud) | §9.14, §5.19 | Approved |
| UC-A-22 | Admin | Support | Manage problem reports | §9.12.1, §5.21 | Approved |
| UC-S-01 | System | Batch | Open scheduled batches (batch open job) | §14, §5.3 | Approved |
| UC-S-02 | System | Batch | Close open batches (batch close job) | §14, §5.3 | Approved |
| UC-S-03 | System | Bid | Close bids at end time | §14, §5.4 | Approved |
| UC-S-04 | System | Bid | Expire unconfirmed bid wins | §14, §5.4 | Approved |
| UC-S-05 | System | Queue | Promote queue entries on batch open | §14, §5.5 | Approved |
| UC-S-06 | System | Queue | Expire specific-date queue entries (30 days) | §14, §5.5 | Approved |
| UC-S-07 | System | Orders | Auto-confirm picked-up orders (7 days) | §14, §5.16 | Approved |
| UC-S-08 | System | Alerts | Match and send keyword alerts (product, batch, skills) | §14, §5.6 | Approved |
| UC-S-09 | System | Alerts | Match and send product subscription notifications | §14, §5.6 | Approved |
| UC-S-10 | System | Reminders | Send pickup reminders | §14, §8.2 | Approved |
| UC-S-11 | System | SMS | Send SMS notifications | §8 | Approved |
| UC-S-12 | System | Media | Process image upload | §5.8, §14 | Approved |
| UC-S-13 | System | Media | Process video upload (Mux) | §5.8, §14 | Approved |
| UC-S-14 | System | Media | Clean up orphaned uploads | §5.8, §14 | Approved |
| UC-S-15 | System | Plans | Check producer plan expiry and cap LIFO pause | §5.12, §5.12.1, §14 | Approved |
| UC-S-16 | System | Signals | Compute bid collusion and queue cancel flags | §14, §5.16 | Approved |
| UC-S-17 | System | Rate limits | Reset keyword alert daily counters | §14, §8.4 | Approved |
| UC-S-18 | System | Trust | Recompute trust badge tiers | §5.19, §14 | Approved |

---

## Format for detailed entries

- **Actor** — primary actor
- **Preconditions** — what must be true
- **Main flow** — numbered happy path
- **Alternates** — numbered deviations
- **Postconditions** — what's true after success
- **Traces to** — spec sections

---

## Member use cases

### UC-B-01 — Sign up as member
- **Actor:** Member
- **Preconditions:** None (or invite code, if `SystemConfig.invite_code_required = true`)
- **Main flow:**
  1. Opens signup page.
  2. Enters email, password, display name, phone.
  3. Optionally enters a 5-digit US ZIP.
  4. Verifies via email link or SMS code.
  5. Account created with `member` role.
  6. Logged in; redirected to Home.
- **Alternates:**
  - A1: Email already registered → prompt to sign in.
  - A2: Phone already registered → block; require support.
  - A3: Verification not completed in 24h → can re-request.
  - A4: Invite code required and not provided → blocked.
  - A5: ZIP invalid format (not 5 digits) → validation error; field optional.
  - A6: OTP rate limit exceeded → wait; error message with retry time.
- **Postconditions:** Person exists with `member` role; `postal_code` set or null.
- **Traces to:** §2, §7.17, §13, §5.16

### UC-B-02 — Log in
- **Actor:** Member
- **Preconditions:** Account exists.
- **Main flow:**
  1. Opens login page.
  2. Enters email and password.
  3. Authenticated; session created; redirected to Home.
- **Alternates:**
  - A1: Wrong credentials → error message.
  - A2: Removed account → block with reason.
- **Postconditions:** Session active.
- **Traces to:** §13

### UC-B-03 — Browse products (with grouping filter and sort)
- **Actor:** Member
- **Preconditions:** Logged in.
- **Main flow:**
  1. Opens Home.
  2. Grouping filter shows `[All] [Food] [Livestock]`. Default: Food (first visit) or last selection (remembered).
  3. Sort dropdown shows: Soonest pickup (default), Newest, Price low-high, Price high-low, Most ordered.
  4. Sees products grouped by producer, each card showing image, name, size, price, availability, delivery label.
  5. Search (debounced) filters within selected grouping.
  6. Taps a product → product detail.
- **Alternates:**
  - A1: No products at all → empty state.
  - A2: No results in filter → empty state with "Clear filters."
  - A3: Grouping = All → results show grouping label per card.
- **Postconditions:** None.
- **Traces to:** §7.1

### UC-B-04 — View product detail
- **Actor:** Member
- **Preconditions:** Product active.
- **Main flow:**
  1. Opens product detail.
  2. Sees image carousel (plan-capped), video (poster + play).
  3. Name, description, producer name (link).
  4. Size, price, trade-accepted label.
  5. Pickup section: city + ZIP only.
  6. Delivery section based on member ZIP and product delivery eligibility.
  7. **Food `ready_now`:** **READY NOW** section — dated `batch` rows **or** Case 3 single-card when `member_picks_handoff_date` (A5). **Food `made_for_pickup`:** **MADE FOR PICKUP** MTO offering (no dated list for offering). **Livestock / legacy food:** **AVAILABLE DATES** or **MADE TO ORDER** as today.
  8. Up to 5 batch rows shown where applicable; expand/collapse. Sold-out → Queue. No listings → "Notify me."
  9. About producer section with top 3 skills + "See all."
  10. Sticky CTA reflects selection; **Add to cart** when vendor cart enabled (homogeneous grouping).
- **Alternates:**
  - A1: No ZIP set → "Set your ZIP in settings."
  - A2: All batches sold out → section shows "All open batches are sold out."
  - A3: Bid has active bids → buy-now and trade disabled (livestock); food products hide bid UI.
  - A4: Food product — no bid section shown.
  - A5: Food `ready_now` + `member_picks_handoff_date` — **READY NOW** single-card pattern; no dated row list for purchase.
- **Postconditions:** None.
- **Traces to:** §7.2, §5.11, §5.22

### UC-B-04c — View ready-now choose-date-at-checkout listing
- **Actor:** Member
- **Preconditions:** Product active; open Case 3 pool with availability.
- **Main flow:**
  1. Opens product detail (M5).
  2. Sees one **READY NOW** primary card with pool count and **"Buy now — choose pickup date"** CTA (no row selection).
- **Alternates:**
  - A1: Pool sold out → card shows sold out; no buy CTA.
- **Postconditions:** None.
- **Traces to:** §7.2, `docs/ui.md` M5

### UC-B-05 — Buy product (pickup or delivery)
- **Actor:** Member
- **Preconditions:** Batch is open with availability **or** Case 3 pool open with availability; buy-now enabled; no active bids on batch.
- **Main flow:**
  1. Selects quantity, taps "Buy now."
  2. Checkout: quantity, fulfillment (Pickup / Delivery), payment preference, optional note. **Case 3 (A6):** includes **pickup date** picker; commit materializes `batch` row.
  3. Delivery fee shown next to Delivery radio ("Delivery — $5.00" or "Delivery — Free"); total updates live.
  4. Confirms → order created, stock reserved, producer notified.
  5. Order detail shows QR codes + handles.
- **Alternates:**
  - A1: Batch sold out between view and submit → error; retry.
  - A2: Delivery ZIP not eligible → only pickup offered.
  - A3: Payment = trade, note empty → validation error.
- **Postconditions:** Order created with `sale_channel = buy_now`, `batch_id` set (materialized row id for Case 3).
- **Traces to:** §7.3, §11.2

### UC-B-05c — Buy ready-now on-hand with checkout handoff date
- **Actor:** Member
- **Preconditions:** Open Case 3 pool; `available_quantity ≥ qty`.
- **Main flow:**
  1. M5 → **Buy now**.
  2. M6 → pick eligible pickup local date.
  3. Confirm → pool decrement → materialized `batch` row → order `ordered`.
- **Alternates:**
  - A1: Pool race on last unit → one succeeds; other defined failure.
  - A2: Optional per-day cap full for chosen date when cap set; other dates may remain eligible.
  - A3: Pool 0 between view and submit → reject.
- **Postconditions:** Order on materialized `batch` row; pool updated.
- **Traces to:** §7.3, §5.3, §11.2

### UC-B-06 — Place a bid on a bid lot
- **Actor:** Member
- **Preconditions:** Bid lot open (`ends_ts > now`); member not already the highest bidder.
- **Main flow:**
  1. Taps "Place bid."
  2. Enters amount (≥ current high + $1.00, or ≥ reserve if first bid).
  3. Validates; if valid and before `ends_ts`, bid placed.
  4. Producer notified if new high bid.
- **Alternates:**
  - A1: Amount below minimum → rejected with error showing current high.
  - A2: Bid lot closed between view and submit → error.
  - A3: Reserve set, amount below → warning; member can adjust or submit.
- **Postconditions:** Bid `active`.
- **Traces to:** §7.4, §5.4

### UC-B-07 — Rebid after being outbid (inline form)
- **Actor:** Member
- **Preconditions:** Bid lot open; member's bid is not currently winning; member has previously bid.
- **Main flow:**
  1. Opens bid detail; sees "Outbid" status.
  2. Inline form shows current high + "Minimum bid: $X.XX."
  3. Enters new amount; taps "Place bid."
  4. Screen refreshes in place; status becomes "Winning" (if highest) or remains "Outbid" (if race).
  5. Toast "Bid placed."
- **Alternates:**
  - A1: Race — someone placed higher between load and submit → error "Someone placed a higher bid. Current high is $X.XX. Try again."; form stays visible.
  - A2: Bid lot closed between load and submit → error; form hides; status updates.
- **Postconditions:** New bid `active` (previous bid superseded).
- **Traces to:** §7.13

### UC-B-08 — Confirm bid win
- **Actor:** Member
- **Preconditions:** Bid lot closed with member as provisional winner; within `confirm_window_hours`.
- **Main flow:**
  1. Receives SMS with link.
  2. Opens bid detail; chooses Pickup or Delivery.
  3. Confirms → order created with `sale_channel = auction`, `batch_id` set.
  4. Producer notified.
  5. Order detail shows QR codes + handles.
- **Alternates:**
  - A1: No confirmation within window → win lapses; next bidder notified.
  - A2: Already confirmed → link shows "already confirmed."
  - A3: Delivery ZIP not eligible → only pickup offered.
- **Postconditions:** Order created; stock committed.
- **Traces to:** §7.5, §5.4

### UC-B-09 — Place a product trade offer
- **Actor:** Member
- **Preconditions:** Product has trade channel enabled; no active bids on batch.
- **Main flow:**
  1. Taps "Trade."
  2. Chooses fulfillment (pickup or delivery).
  3. Enters optional note describing trade.
  4. Order created with `sale_channel = trade`.
  5. Producer notified.
- **Alternates:**
  - A1: Bid has active bids → trade disabled.
  - A2: Delivery ZIP not eligible → pickup only.
- **Postconditions:** Order created.
- **Traces to:** §7.6, §11.4

### UC-B-10 — Join the queue
- **Actor:** Member
- **Preconditions:** Batch is sold out or no batch is open.
- **Main flow:**
  1. Taps "Join queue."
  2. Optionally specifies target date (specific date) or "next available."
  3. Selects quantity, payment preference, optional note.
  4. Queue entry created; position assigned FIFO per product.
  5. SMS confirming position.
- **Alternates:**
  - A1: Already in queue for this product → error; show current entry.
  - A2: Batch is open with availability → queue not offered (order directly).
- **Postconditions:** QueueEntry `waiting`.
- **Traces to:** §7.9, §5.5

### UC-B-11 — Cancel a queue entry
- **Actor:** Member
- **Preconditions:** Queue entry `waiting` or `notified`.
- **Main flow:**
  1. Opens My activity → Queue.
  2. Taps "Leave queue."
  3. Confirms; entry status `cancelled`.
- **Alternates:**
  - A1: Entry already fulfilled → cancel disabled.
- **Postconditions:** Entry `cancelled`.
- **Traces to:** §7.10

### UC-B-12 — View my activity
- **Actor:** Member
- **Preconditions:** Logged in.
- **Main flow:**
  1. Opens My activity.
  2. Tabs: Orders / Bids / Queue.
  3. Each tab shows active items and past items.
  4. Tap any item → detail screen.
- **Alternates:**
  - A1: Empty tab → empty state.
- **Postconditions:** None.
- **Traces to:** §7.11

### UC-B-13 — View order detail
- **Actor:** Member
- **Preconditions:** Order exists and belongs to member.
- **Main flow:**
  1. Opens order detail.
  2. Sees status badge, items with images.
  3. Pickup: full pickup address + copy button + producer phone (tappable). Delivery: "Arrange directly with producer."
  4. Payment preference and confirmed total.
  5. Payment QR codes + handles with copy buttons; disclaimer.
  6. Note from buyer.
  7. Timeline of events.
  8. Actions available based on status.
- **Alternates:**
  - A1: Order cancelled → no QR/payment sections; cancellation reason shown.
  - A2: Order picked up → "Picked up" badge; no actions.
- **Postconditions:** None.
- **Traces to:** §7.12, §11.8

### UC-B-43 — Edit an order while ordered

- **Actor:** Member (order owner)
- **Preconditions:** `order.status = ordered`; batch still open before close (same window as cancel).
- **Main flow:**
  1. Opens order detail (M9) and taps **Edit order**.
  2. Changes one or more allowed fields: quantity; **`member_note`**; MTO pickup local date; roving MTO same-day pickup location (capacity group sibling).
  3. Saves → `PATCH /api/orders/{ref}` revalidates stock / MTO day cap, updates order and snapshot when needed.
  4. Producer receives transactional **`order_updated`** SMS when quantity, pickup date, or pickup location changed (not note-only).
- **Alternates:**
  - A1: Batch-mode dated row / delivery fulfillment → only quantity + note editable.
  - A2: Skills trade order → note only.
  - A3: Status not `ordered` or batch closed → edit blocked.
- **Postconditions:** Order row reflects edits; reservations adjusted; producer notified per rules.
- **Traces to:** §5.3, §7.12, §8.2

### UC-B-14 — Cancel an order
- **Actor:** Member
- **Preconditions:** Order status `ordered`; batch not yet closed.
- **Main flow:**
  1. Taps "Cancel order."
  2. Confirms in dialog.
  3. Order → `cancelled`; stock released; producer notified.
- **Alternates:**
  - A1: Batch already closed → cancel disabled.
  - A2: Order already ready/picked up → cancel disabled.
- **Postconditions:** Order `cancelled`.
- **Traces to:** §7.12

### UC-B-15 — Confirm receipt of order
- **Actor:** Member
- **Preconditions:** Order status `ready`; `picked_up_source` null.
- **Main flow:**
  1. Opens order detail.
  2. Taps "Confirm receipt."
  3. Order → `picked_up`; `picked_up_source = buyer`.
- **Alternates:**
  - A1: Producer already marked picked up → button hidden.
  - A2: Auto-confirmed after 7 days → button hidden.
- **Postconditions:** Order picked up.
- **Traces to:** §7.12, §5.16

### UC-B-16 — Copy pickup address
- **Actor:** Member
- **Preconditions:** Order is pickup; full address visible.
- **Main flow:**
  1. Taps copy icon next to address.
  2. Address copied to clipboard (formatted "123 Main St, Springfield, IL 62704").
  3. Toast "Address copied."
- **Alternates:**
  - A1: Clipboard access denied → toast "Couldn't copy. Select the address manually."
- **Postconditions:** None.
- **Traces to:** §7.12

### UC-B-17 — Copy payment handle
- **Actor:** Member
- **Preconditions:** Order has QR codes with handles.
- **Main flow:**
  1. Taps copy icon next to handle.
  2. Handle copied to clipboard.
  3. Toast "Handle copied."
- **Alternates:** Same as UC-B-16.
- **Postconditions:** None.
- **Traces to:** §7.12, §5.9

### UC-B-18 — Manage SMS preferences
- **Actor:** Member
- **Preconditions:** Logged in.
- **Main flow:**
  1. Opens Settings → SMS.
  2. Toggles: order updates (locked on), bid updates (locked on), pickup reminders, keyword alerts, product subscriptions, marketing.
  3. Saves.
- **Alternates:**
  - A1: Attempt to disable locked toggle → disabled.
- **Postconditions:** Preferences saved.
- **Traces to:** §7.14

### UC-B-19 — Add a keyword alert
- **Actor:** Member
- **Preconditions:** Logged in; under 20 keywords.
- **Main flow:**
  1. Opens Settings → Keyword alerts.
  2. Adds keyword.
  3. Alert active.
- **Alternates:**
  - A1: Duplicate keyword → error or update.
  - A2: Empty keyword → blocked.
  - A3: Limit reached → blocked.
- **Postconditions:** KeywordAlert `active`.
- **Traces to:** §7.15, §5.6

### UC-B-20 — Pause or delete a keyword alert
- **Actor:** Member
- **Preconditions:** Alert exists.
- **Main flow:**
  1. Opens Settings → Keyword alerts.
  2. Toggles pause or taps delete.
- **Alternates:** None.
- **Postconditions:** Alert paused or deleted.
- **Traces to:** §7.15

### UC-B-21 — View keyword match history
- **Actor:** Member
- **Preconditions:** Alert has fired at least once.
- **Main flow:**
  1. Opens keyword detail.
  2. Sees match count (last 30 days) and recent matches.
- **Alternates:**
  - A1: No matches → empty state.
- **Postconditions:** None.
- **Traces to:** §7.15

### UC-B-22 — Subscribe to a product
- **Actor:** Member
- **Preconditions:** Product has no open batches, or member taps "Notify me instead" from product detail.
- **Main flow:**
  1. Taps "Notify me when available."
  2. ProductSubscription created (status `active`).
  3. Fires on every new batch of that product.
- **Alternates:**
  - A1: Already subscribed → "You're subscribed" state.
- **Postconditions:** ProductSubscription active.
- **Traces to:** §7.2, §5.6

### UC-B-23 — Unsubscribe from a product
- **Actor:** Member
- **Preconditions:** Active subscription exists.
- **Main flow:**
  1. Opens product detail or Settings → Subscriptions.
  2. Taps "Unsubscribe."
  3. Subscription `paused` or removed.
- **Alternates:** None.
- **Postconditions:** Subscription removed/paused.
- **Traces to:** §7.2

### UC-B-24 — Request producer role
- **Actor:** Member
- **Preconditions:** Logged in; not already a producer.
- **Main flow:**
  1. Opens Settings → "Become a producer."
  2. Submits request (with optional note about what they produce).
  3. Admin reviews in Triage.
  4. On approval: `producer` role granted; wizard on next login.
  5. On denial: email with reason and appeal path.
- **Alternates:**
  - A1: Already producer → button hidden.
- **Postconditions:** Pending request created.
- **Traces to:** §6.1, §9.1

### UC-B-25 — Upload a payment QR code
- **Actor:** Member or producer
- **Preconditions:** Logged in; under 10 QR codes.
- **Main flow:**
  1. Opens Settings → Payment QR codes.
  2. Sees helper text about how to get a QR code.
  3. Taps "Add QR code"; selects platform.
  4. Uploads image (client-resized, WebP q80, EXIF stripped).
  5. Optionally enters label and handle (≤100 chars).
  6. Preview shown; saves.
  7. MediaUpload processes; PaymentQR active.
- **Alternates:**
  - A1: File too large → rejected.
  - A2: Wrong type → rejected.
  - A3: 10 QR limit reached → blocked.
  - A4: Processing failure → `failed`; retry.
- **Postconditions:** PaymentQR active.
- **Traces to:** §7.16, §5.9

### UC-B-26 — Remove a payment QR code
- **Actor:** Member or producer
- **Preconditions:** QR exists.
- **Main flow:**
  1. Opens Settings → Payment QR codes.
  2. Taps delete on a QR.
  3. Confirms; QR soft-deleted.
- **Alternates:** None.
- **Postconditions:** QR removed.
- **Traces to:** §7.16

### UC-B-27 — Support the community
- **Actor:** Any visitor (logged in or not)
- **Preconditions:** `support_modal_enabled = true`.
- **Main flow:**
  1. Sees "Support the community" banner on Home.
  2. Taps it; modal opens with founder explanation, funding goal + progress (if enabled), founder QR codes + handles.
  3. Visitor scans or copies handle to pay offline.
  4. Disclaimer shown.
- **Alternates:**
  - A1: Modal disabled → banner hidden.
  - A2: Funding disabled → no goal shown.
  - A3: No founder QRs → "contact founder" message.
- **Postconditions:** None tracked.
- **Traces to:** §11.6

### UC-B-28 — Browse skills wanted
- **Actor:** Member
- **Preconditions:** Logged in.
- **Main flow:**
  1. Opens "Skills wanted" from bottom nav.
  2. Sees all active entries across producers, grouped by producer.
  3. Filters by keyword (client-side).
  4. Selects one or more from same producer.
- **Alternates:**
  - A1: No entries → empty state.
  - A2: Selected entries from multiple producers → error.
  - A3: Logged out → redirect to login.
- **Postconditions:** None.
- **Traces to:** §7.7, §5.13

### UC-B-29 — Offer trade (one or more skills)
- **Actor:** Member
- **Preconditions:** At least one active skills-wanted entry; logged in.
- **Main flow:**
  1. Opens offer flow from one or more selected skills.
  2. Note required describing offer.
  3. Optionally chooses fulfillment.
  4. Optionally selects which product the trade is for.
  5. Order created with `sale_channel = trade`, `OrderSkillWanted` rows.
  6. Producer notified by SMS listing all skills.
- **Alternates:**
  - A1: Skills from multiple producers → error.
  - A2: Note empty → validation error.
- **Postconditions:** Trade order created.
- **Traces to:** §7.8, §5.13

### UC-B-30 — Submit a feedback suggestion
- **Actor:** Member
- **Preconditions:** Logged in.
- **Main flow:**
  1. Opens Feedback board.
  2. Taps "+ New."
  3. Sees note: "This is for platform improvements, not producer requests."
  4. Enters title (required, ≤140 chars), description (optional).
  5. Submits → Feedback `open`.
- **Alternates:**
  - A1: Title empty → blocked.
- **Postconditions:** Feedback `open`.
- **Traces to:** §7.19, §5.14

### UC-B-31 — Upvote or remove vote
- **Actor:** Member
- **Preconditions:** Feedback item exists; status not `declined`.
- **Main flow:**
  1. Opens Feedback list.
  2. Taps upvote button.
  3. Vote recorded; score increments.
  4. Taps again → vote removed; score decrements.
- **Alternates:**
  - A1: Rate limit (20/day) exceeded → toast "You've reached your daily limit of 20 votes."
  - A2: Item `declined` → voting disabled.
- **Postconditions:** Vote recorded or removed.
- **Traces to:** §7.18, §5.14

### UC-B-32 — Edit or delete own feedback
- **Actor:** Member
- **Preconditions:** Own feedback; within 24h; status `open`.
- **Main flow:**
  1. Opens Feedback list; finds own item.
  2. Edits or deletes.
- **Alternates:**
  - A1: >24h since submission → edit/delete disabled.
  - A2: Status not `open` → edit/delete disabled.
- **Postconditions:** Feedback edited or deleted.
- **Traces to:** §7.18

### UC-B-33 — Browse feedback
- **Actor:** Member
- **Preconditions:** Logged in.
- **Main flow:**
  1. Opens Feedback.
  2. Sees items sorted by score descending, then created_ts.
  3. Filters by status.
  4. Taps item → expands with description and admin note.
- **Alternates:**
  - A1: Empty → empty state.
- **Postconditions:** None.
- **Traces to:** §7.18

### UC-B-40 — Report a problem
- **Actor:** Member
- **Preconditions:** Logged in.
- **Main flow:**
  1. Opens Settings → **Report a problem** (M27).
  2. Reads callout: bugs/broken behavior here; platform ideas on Feedback board; producer questions via order contact.
  3. Enters summary/title (required) and description with steps to reproduce (required).
  4. Optionally confirms or edits page URL (pre-filled from current page on client).
  5. Optionally attaches one screenshot (image only; direct-to-R2 upload).
  6. Submits → `ProblemReport` with `status = open`; user agent stored server-side from request header.
  7. Sees thank-you state; **no SMS**.
- **Alternates:**
  - A1: Title or description empty → validation error.
  - A2: Not logged in → redirect to sign-in.
  - A3: Invalid or foreign `screenshotMediaUploadId` → submit rejected.
- **Postconditions:** Private report visible to admins only; not listed on `/feedback`.
- **Traces to:** §7.25, §5.21

### UC-B-41 — Select MTO pickup date at checkout
- **Actor:** Member
- **Preconditions:** Open MTO **offering** for product; member authenticated; offering not paused; listing `close_ts` in future.
- **Main flow:**
  1. Opens checkout from MTO offering (`offeringBatchId` or product + offering resolution).
  2. Sees **default pickup date** = earliest eligible within horizon (server; §5.3).
  3. May open date picker and select **any enabled** future eligible date (not beyond `max_pickup_days_ahead` / system default).
  4. Confirms quantity, fulfillment, payment → order created on **materialized** slice `batch_id`.
- **Alternates:**
  - A1: Selected date ineligible (past lead, wrong DOW, cap full, beyond horizon) → 422 specific error (distinct codes for cap vs horizon vs other).
  - A2: No eligible date in horizon → empty state; cannot place order.
  - A3: Offering paused/closed → checkout blocked (existing acceptance rules).
- **Postconditions:** Order exists; slice batch exists or reused; stock + day cap reserved.
- **Traces to:** §7.3, §5.3

### UC-B-42 — View MTO offering on product detail
- **Actor:** Member
- **Preconditions:** Product has open MTO offering.
- **Main flow:** Product detail shows MTO section — **MADE FOR PICKUP** (food) or **MADE TO ORDER** (livestock/legacy) — with lead time, location, buy CTA; navigates to checkout with offering id.
- **Alternates:** A1: Legacy mixed listings → both sections possible until strict one-style migration; food target state is one primary style.
- **Postconditions:** Member can start MTO checkout.
- **Traces to:** §7.2, §5.22, `docs/ui.md` M5

### UC-B-44 — Manage vendor cart lines
- **Actor:** Member
- **Preconditions:** Logged in; producer has open buyable rows/offering.
- **Main flow:**
  1. Adds lines from M5 (**Add to cart**); cart scoped to one producer and one `grouping` (`food` or `livestock`).
  2. Edits quantity, MTO pickup date, roving row (`batch_id`) pre-commit on M29.
  3. Removes lines; proceeds to M30.
- **Alternates:**
  - A1: Add line with mismatched grouping → 422.
  - A2: Duplicate `batch_id` on cart → merge qty or reject per UC-SC-13 cart variant.
  - A3: Trade cart — only trade-enabled products; separate from buy-now cart.
- **Postconditions:** Cart lines updated (no stock held).
- **Traces to:** §5.23, `docs/ui.md` M29

### UC-B-45 — Vendor checkout (checkout group + N orders)
- **Actor:** Member
- **Preconditions:** Valid cart lines; no active bids on lines; delivery ZIP intersection if delivery selected.
- **Main flow:**
  1. Opens M30; system validates all lines.
  2. Chooses shared fulfillment, payment preference, optional note; sees threshold discount if rule matches buy-now subtotal.
  3. Confirms → transaction creates `VendorCheckoutGroup` + 1..N `Order` rows; bundled SMS when N > 1.
  4. Lands on M31 or confirmation with group ref.
- **Alternates:**
  - A1: Any line fails at commit → entire checkout rolls back (all-or-nothing).
  - A2: MTO multiple pickup dates → warning shown; still allowed.
  - A3: Food cart → one group delivery fee (F2); livestock → per-order fees (F1).
- **Postconditions:** Group and orders created; cart lines cleared.
- **Traces to:** §5.23, §7.3, UC-B-05 (per-order lifecycle unchanged)

### UC-B-46 — View checkout group
- **Actor:** Member or producer (counterparty)
- **Preconditions:** `VendorCheckoutGroup` exists; caller is member or producer on group.
- **Main flow:**
  1. Opens M31 (or producer orders grouping).
  2. Sees **At checkout** snapshot and **Current** totals; child orders with status.
  3. Taps child order → M9 / producer order with cart-checkout tag.
- **Alternates:** A1: Producer edits one order qty/date → Current totals update; discount snapshot R1 footnote if needed.
- **Postconditions:** None.
- **Traces to:** §7.3a, `docs/ui.md` M31

### UC-B-34 — Manage my ZIP code
- **Actor:** Member
- **Preconditions:** Logged in.
- **Main flow:**
  1. Opens Settings → Profile.
  2. Sees current ZIP (or blank).
  3. Enters or updates 5-digit US ZIP.
  4. Saves; changes affect delivery eligibility immediately.
- **Alternates:**
  - A1: Invalid format → validation error.
  - A2: Clear → delivery unavailable until set again.
- **Postconditions:** `postal_code` updated.
- **Traces to:** §7.17, §5.11

### UC-B-35 — Appeal a denied producer application
- **Actor:** Member (denied applicant)
- **Preconditions:** Application denied; denial email received.
- **Main flow:**
  1. Opens denial email; reads reason and appeal instructions.
  2. Contacts founder via email reply or via the Feedback board (with a note that it's an appeal).
  3. Founder reviews offline.
- **Alternates:**
  - A1: No response from founder → nothing automated; applicant may re-apply later.
- **Postconditions:** None (offline).
- **Traces to:** §7.20

### UC-B-36 — View community transparency panel
- **Actor:** Any visitor
- **Preconditions:** None.
- **Main flow:**
  1. Opens transparency panel from footer or Home link.
  2. Sees last 90 days: application count, approval rate, median time-to-decision, approved/denied/pending counts.
  3. No individual applicant info shown.
- **Alternates:** None.
- **Postconditions:** None.
- **Traces to:** §7.21, §9.15

### UC-B-37 — View producer public profile
- **Actor:** Any visitor (logged-in or logged-out)
- **Preconditions:** Producer has a `ProducerProfile` with valid slug.
- **Main flow:**
  1. Opens `/producers/{slug}` from browse, product detail, or direct link.
  2. Sees display name, tagline, logo or initials, profile video (if set), **trust badge**, product list.
- **Alternates:**
  - A1: Unknown slug → 404.
- **Postconditions:** None.
- **Traces to:** §7.22, §5.18

### UC-B-38 — View member profile
- **Actor:** Member
- **Preconditions:** Logged in.
- **Main flow:**
  1. Opens `/members/{personId}`.
  2. Sees display name and **trust badge** only (no private contact fields for other members).
- **Alternates:**
  - A1: Logged out → redirect to sign-in.
- **Postconditions:** None.
- **Traces to:** §7.23, §5.19

### UC-B-39 — Rate producer after transaction
- **Actor:** Member (buyer on order)
- **Preconditions:** Order `picked_up`; within rating window; member has not yet rated this order.
- **Main flow:**
  1. Opens rate flow from order detail.
  2. Submits score (1–5) and optional private feedback.
  3. Until producer submits, member does not see producer's rating.
  4. After both submit or window closes, member sees producer's score and feedback on this order only.
- **Alternates:**
  - A1: Window closed without member rating → one-sided weight only if producer rated.
- **Postconditions:** `OrderTrustRating` row exists; badge job may update producer tier.
- **Traces to:** §7.24, §5.19

---

## Producer use cases

### UC-P-01 — Complete getting-started wizard
- **Actor:** Producer
- **Preconditions:** Producer role granted; wizard not completed.
- **Main flow:**
  1. Wizard appears on first login.
  2. Step 1: Creates pickup location (address, hours).
  3. Step 2: Creates first product (Layer 1 fields).
  4. Step 3: Creates first batch.
  5. Navigate to dashboard with welcome toast.
- **Alternates:**
  - A1: Skip at any step → wizard saves state; reappears on next login.
  - A2: All steps complete → wizard doesn't reappear.
- **Postconditions:** Producer has pickup location, product, and open batch.
- **Traces to:** §6.2

### UC-P-02 — Create a product
- **Actor:** Producer
- **Preconditions:** Producer role; at least one active pickup location.
- **Main flow:**
  1. Opens "New product."
  2. Fills Layer 1: grouping, name, description, size, price or trade, one photo.
  3. Optionally expands Layer 2: extra photos, video, delivery overrides, default batch quantity.
  4. Saves → product `active`; keyword alerts fire when a batch for that product opens (not on publish alone).
- **Alternates:**
  - A1: No pickup location → prompt to create first.
  - A2: No channel (no price and no trade) → blocked.
  - A3: Media exceeds tier caps → blocked.
  - A4: Video exceeds tier duration → rejected after ingest.
- **Postconditions:** Product active.
- **Traces to:** §6.3, §5.8, §5.11

### UC-P-03 — Edit or pause a product
- **Actor:** Producer
- **Preconditions:** Product belongs to producer.
- **Main flow:**
  1. Opens product edit.
  2. Edits fields.
  3. Saves.
- **Alternates:**
  - A1: Price lock active (open bid) → price field disabled.
  - A2: Pause with open batches → batches paused.
- **Postconditions:** Product updated or paused.
- **Traces to:** §6.4

### UC-P-04 — Manage product photos and video
- **Actor:** Producer
- **Preconditions:** Product belongs to producer.
- **Main flow:**
  1. Opens product edit → media section.
  2. Adds, reorders, or removes images and video within tier caps.
- **Alternates:**
  - A1: Exceeds image cap → blocked.
  - A2: Exceeds video cap → blocked.
  - A3: Video over duration → rejected.
  - A4: Processing failure → retry.
- **Postconditions:** Media updated.
- **Traces to:** §5.8

### UC-P-27 — Duplicate a product
- **Actor:** Producer
- **Preconditions:** Source product exists and belongs to the producer (`draft`, `active`, or `paused`).
- **Main flow:**
  1. Opens product detail (P7) → **Duplicate product**.
  2. `POST /api/products/{id}/duplicate` runs → new product id returned.
  3. Navigates to edit (P6) for the new product with status toast: draft created; add photos before publish.
  4. Producer uploads fresh media on P6 (gallery empty; no images or video copied from source).
- **Expected behavior:**
  - New product is always **`draft`** with name suffixed `" (copy)"` (truncated within 120 characters if needed).
  - Scalar fields and channel settings copy per §6.4; batches, orders, subscriptions, and pause state do not copy.
  - **No keyword alerts** on duplicate; alerts remain tied to batch open, not product save or duplicate.
  - Source product media and upload attachments are untouched.
- **Alternates:**
  - A1: Source has no enabled sales channels → duplicate draft still allowed (publish validation applies later).
  - A2: Another producer’s product id → 404 (not found).
- **Postconditions:** New draft product exists; source unchanged.
- **Traces to:** §6.4

### UC-P-05 — Create a single batch
- **Actor:** Producer
- **Preconditions:** Product active.
- **Main flow:**
  1. Opens "New batch."
  2. **Food:** selects fulfillment style **Ready now** or **Made for pickup** (or inherits `food_fulfillment_kind`). **Livestock / legacy:** mode (**Batch** / **Made to order**). Quantity, pickup location, close-time pattern (and **`batch` mode:** pickup date — food ready-now defaults per §5.22; **`made_to_order` offering:** **lead time (days)**, optional **`max_units_per_pickup_day`**, optional **`max_pickup_days_ahead`**, listing open/close — **no pickup date**).
  3. **`batch` mode:** derived close from pickup shown; pickup window inherited from location. **`made_to_order`:** derived **listing** close shown.
  4. Save → batch created (**`batch` mode** row or MTO **offering**); if `open_ts ≤ now`, batch is `open`; keyword alerts and product subscriptions fire on open (§5.20).
- **Alternates:**
  - A1: Mode change attempted after open → blocked (immutable).
  - A2: Derived close in past → validation error.
  - A3: **`batch` mode:** pickup date in past → validation error.
  - A4: **`batch` mode:** `ready_ts ≥ pickup_window_start` → validation error.
  - A5: **`made_to_order`:** pickup date provided at create → validation error (offering must not fix pickup at create).
  - A6: **`made_to_order`:** `lead_time_days` missing → validation error.
  - A7: **`made_to_order`:** listing `close_ts` not after `open_ts` → validation error.
  - **Case 3 branch:** no pickup date at create; pool + `member_picks_handoff_date`; `lead_time_days = 0` on pool.
  - **A8:** `member_picks_handoff_date` without pool qty → validation error.
  - **A9:** Case 3 pool with `lead_time_days ≠ 0` → validation error.
- **Postconditions:** Batch created.
- **Traces to:** §6.5, §5.3, §5.22

### UC-P-05c — Create ready-now listing (member chooses handoff date)
- **Actor:** Producer
- **Preconditions:** Product `food_fulfillment_kind = ready_now`; strict one style satisfied (UC-SC-146).
- **Main flow:**
  1. P9 Case 3 path — on-hand quantity, pickup location, listing close, optional horizon, optional per-day cap.
  2. Save → pool with `member_picks_handoff_date = true` → listing open.
- **Postconditions:** Capacity group buyable from M5 without dated row sprawl.
- **Traces to:** §6.5, §5.3, §5.22

### UC-P-30 — Set food fulfillment kind on product
- **Actor:** Producer
- **Preconditions:** Product `grouping = food`.
- **Main flow:**
  1. On create (P4/P6) or edit, selects **Ready now** or **Made for pickup** (`food_fulfillment_kind`).
  2. Save → kind stored; P7/P9 use presets and labels.
- **Alternates:**
  - A1: `grouping = livestock` → field hidden; API rejects non-null kind.
  - A2: Change kind while opposing style has non-terminal batches → API warn/block (strict).
- **Postconditions:** `food_fulfillment_kind` set.
- **Traces to:** §5.22, §6.3

### UC-P-06 — Create multiple batches
- **Actor:** Producer
- **Preconditions:** Product active.
- **Main flow:**
  1. Opens "Create batches for the week."
  2. Selects **`batch` mode** (date-range multi-create does not apply to MTO offerings — use P9 single offering). Enters date range, frequency (Daily / Weekdays / Specific days), mode, quantity, pickup location, close-time pattern.
  3. Live preview shows each batch validated individually.
  4. Valid batches created; grouped under one `creation_event_id`.
  5. Navigate to batch group management.
- **Alternates:**
  - A1: Some batches invalid (derived close in past) → warnings shown; only valid created.
  - A2: Pickup hours don't match batch dates → warning shown.
  - A3: No valid batches → blocked.
- **Postconditions:** N batches created.
- **Traces to:** §6.5, §5.3

### UC-P-06b — Create roving capacity group (shared pool)
- **Actor:** Producer
- **Preconditions:** Product active; at least two active pickup locations when using multi-location path.
- **Main flow (`batch` mode):**
  1. Opens roving multi-batch create (P10 capacity-sharing path) or equivalent from P9 link.
  2. Selects **multiple pickup locations**, date range, frequency, **one total quantity**, close-time pattern.
  3. Preview shows one row per (location × date) with shared cap in header; one shared **`close_ts`** on all rows.
  4. Save → N batch rows + **`BatchCapacityPool`** under one `creation_event_id` → P12.
- **Main flow (`made_to_order` offerings):**
  1. Opens roving MTO create (P9 extension).
  2. Selects multiple locations; **one** shared `max_units_per_pickup_day` (optional), lead time, listing window, `max_pickup_days_ahead`.
  3. Save → multiple offering rows + pool with canonical MTO fields → P12.
- **Alternates:**
  - A1: Legacy P10 (single location, per-batch quantity) → no pool; unchanged UC-P-06 behavior.
  - A2: Mixed `batch` + `made_to_order` in one group → validation error at create.
  - A3: Mismatched MTO listing settings across locations in one roving group → validation error.
  - A4: Invalid preview rows skipped; zero valid → blocked.
- **Postconditions:** Capacity group exists; members see separate buyable rows per location/date with shared "N left" when pool active (batch-mode roving **without** `member_picks_handoff_date` unchanged — M5 row pick). Case 3 uses P9, not P10 multi-row prerequisite.
- **Traces to:** §6.5, §5.3

### UC-P-07 — Duplicate a batch
- **Actor:** Producer
- **Preconditions:** Source batch exists.
- **Main flow:**
  1. Opens batch detail → "Duplicate."
  2. Prompted for new pickup date (default: same day next week).
  3. Save → new batch created with same settings but new date.
- **Alternates:**
  - A1: Derived close in past → validation error.
- **Postconditions:** New batch created.
- **Traces to:** §6.5

### UC-P-08 — Pause, close early, cancel a batch
- **Actor:** Producer
- **Preconditions:** Batch exists.
- **Main flow:**
  - **Pause:** new orders blocked; existing orders unaffected; if bid open, bid cancelled. On MTO **offerings**, blocks new checkout; materialized **slices** follow same pause on that batch row if paused individually.
  - **Close early:** new orders blocked; existing orders unaffected. On MTO **offerings**, ends listing acceptance; in-flight orders on slices continue.
  - **Cancel:** orders cancelled, queue entries cancelled, bids cancelled, stock released, all affected members notified. Applies to offerings and slices per existing cascade rules.
- **Alternates:**
  - A1: Batch already closed/ready/picked up → some actions unavailable.
- **Postconditions:** Batch status updated.
- **Traces to:** §6.5, §5.3

### UC-P-09 — Mark a batch ready
- **Actor:** Producer
- **Preconditions:** Batch status `open` or `closed`.
- **Main flow:**
  1. Opens batch → "Mark ready."
  2. Confirms; `ready_actual_ts` set; batch status `ready`.
  3. Members with orders notified by SMS.
- **Alternates:**
  - A1: Already ready → no-op.
- **Postconditions:** Batch ready; members notified.
- **Traces to:** §6.5

### UC-P-10 — Manage batch group
- **Actor:** Producer
- **Preconditions:** Batch group exists (from multi-batch creation).
- **Main flow:**
  1. Opens batch group management (P12).
  2. Sees all non-archived batches in group with status and order counts, plus group totals. When **`BatchCapacityPool`** exists, shared **quantity on the group header** only (e.g. "32 / 40 remaining") — not repeated on each batch row.
  3. Can tap individual batches to manage on P11.
  4. Can **Cancel all batches** when at least one batch is cancellable — strong confirmation → `POST /api/batches/group/{creation_event_id}/cancel` → eligible batches cancelled (orders, queue, bids cascaded; members notified); ineligible batches skipped; inline result on P12.
  5. Can **Delete all batches** when **every** batch in the group meets UC-P-26 delete rules (zero orders; `scheduled`, `open`, or `cancelled`) — destructive confirmation → `DELETE /api/batches/group/{creation_event_id}` → all batches hard-deleted → product detail (P7).
  6. Can **Archive all batches** when **every** batch meets UC-P-26 archive rules — confirmation → `POST /api/batches/group/{creation_event_id}/archive` → `archived_at` set on all → product detail (P7).
- **Alternates:**
  - A1: Some batches already past terminal state → not affected by cancel all.
  - A2: Mixed delete eligibility → **Delete all** disabled; helper shows *N of M* qualify; producer uses P11 per batch or cancels first.
  - A3: Mixed archive eligibility → **Archive all** disabled; helper shows *N of M* qualify; producer manages batches individually (e.g. delete zero-order open batches before archiving the rest).
  - A4: API called while group fails all-or-nothing check → 422 with message; UI shows error inline.
- **Postconditions:** Group updated (cancel), removed from producer lists (delete), or hidden from producer/member catalog surfaces (archive); orders and platform history unchanged on archive.
- **Traces to:** §5.3, §6.5 (see also UC-P-26)

### UC-P-11 — Manage pickup locations
- **Actor:** Producer
- **Preconditions:** Producer role.
- **Main flow:**
  1. Opens Settings → Pickup locations.
  2. Adds/edits: label, address, hours (weekly recurring), notes.
  3. Soft-delete if no active batches reference it.
- **Alternates:**
  - A1: Delete blocked if active batches reference location → error with list.
- **Postconditions:** Location list updated.
- **Traces to:** §6.6, §5.10

### UC-P-12 — Manage delivery defaults
- **Actor:** Producer
- **Preconditions:** Producer role.
- **Main flow:**
  1. Opens Settings → Delivery.
  2. Sets default availability, default ZIPs (tag input), default fee.
  3. Saves.
- **Alternates:** None.
- **Postconditions:** Defaults updated; products without overrides inherit.
- **Traces to:** §6.7, §5.11

### UC-P-31 — Configure cart threshold discount
- **Actor:** Producer
- **Preconditions:** Producer role.
- **Main flow:**
  1. Opens producer settings (cart discount extension).
  2. Sets one active rule: minimum subtotal (cents), percent or fixed discount, member-facing label.
  3. Saves → members see rule on M29/M30 when buy-now subtotal qualifies.
- **Alternates:** A1: Paused rule → hidden from members. A2: Trade-only cart → no discount (no subtotal).
- **Postconditions:** `ProducerCartDiscount` updated.
- **Traces to:** §5.23, `docs/ui.md` producer settings

### UC-P-13 — Manage skills wanted
- **Actor:** Producer
- **Preconditions:** Producer role.
- **Main flow:**
  1. Opens Settings → Skills wanted.
  2. Adds (skill, description), edits, removes.
  3. Adding triggers keyword alerts.
- **Alternates:**
  - A1: Skill empty → blocked.
  - A2: Description > 300 chars → blocked.
- **Postconditions:** Skills list updated; keyword alerts fired.
- **Traces to:** §6.8, §5.13

### UC-P-14 — Create a bid lot on a batch
- **Actor:** Producer
- **Preconditions:** Batch is `batch` mode; has available quantity; no existing open bid on the batch.
- **Main flow:**
  1. Opens batch → "Create bid."
  2. Enters quantity (≤ available), reserve (optional), end time (must satisfy constraint), confirm window (default 24h, min 1h).
  3. Creates bid; stock reserved; members can bid.
- **Alternates:**
  - A1: Batch is `made_to_order` → bid not available.
  - A2: `ends_ts + confirm_window > close_ts` → validation error.
  - A3: Quantity > available → validation error.
  - A4: Existing open bid → blocked (one bid per batch).
- **Postconditions:** Auction open; stock reserved.
- **Traces to:** §6.9, §5.4

### UC-P-15 — Cancel a bid
- **Actor:** Producer
- **Preconditions:** Bid open; before `ends_ts`.
- **Main flow:**
  1. Opens bid management → "Cancel bid."
  2. Enters reason.
  3. Bid cancelled; bidders notified; stock released.
- **Alternates:**
  - A1: Bid already closed → cancel unavailable.
- **Postconditions:** Auction `cancelled`.
- **Traces to:** §6.9, §5.4

### UC-P-16 — View bid status and bids
- **Actor:** Producer
- **Preconditions:** Bid exists.
- **Main flow:**
  1. Opens bid management.
  2. Sees each bid with bidder display name (link to member profile for logged-in members), amount, time placed, plus high bid, reserve status, time remaining, and outcome.
- **Alternates:**
  - A1: No bids yet → empty list.
- **Postconditions:** None.
- **Notes:** Members do not see other bidders' names on product detail, My activity, or bid detail (see UC-SC-94).
- **Traces to:** §6.9

### UC-P-17 — View orders (grouped by batch date)
- **Actor:** Producer
- **Preconditions:** Producer role.
- **Main flow:**
  1. Opens Orders.
  2. Sees orders grouped by batch pickup date (Today / Next / Later / Past).
  3. Filters by status.
- **Alternates:**
  - A1: No orders → empty state.
- **Postconditions:** None.
- **Traces to:** §6.10

### UC-P-18 — View order detail (producer view)
- **Actor:** Producer
- **Preconditions:** Order belongs to producer's product.
- **Main flow:**
  1. Opens order detail.
  2. Sees buyer first name, phone, pickup address (or delivery ZIP), payment preference, note, timeline.
  3. Actions: mark picked up, cancel order.
- **Alternates:** None.
- **Postconditions:** None.
- **Traces to:** §6.10, §11.8

### UC-P-19 — Mark order picked up (with settled amount)
- **Actor:** Producer
- **Preconditions:** Order status `ready`.
- **Main flow:**
  1. Taps "Mark picked up."
  2. Dialog: "As confirmed ($X.XX)" (default) or "Different amount."
  3. If "Different amount," enters amount and optional notes.
  4. Confirms → order `picked_up`, `picked_up_source = producer`; `settled_amount_cents` set if different.
- **Alternates:**
  - A1: Already picked up → no-op.
  - A2: Buyer already confirmed → no-op (source stays buyer).
- **Postconditions:** Order picked up; settled amount recorded.
- **Traces to:** §6.5, §11.8

### UC-P-20 — Edit settled amount after pickup
- **Actor:** Producer
- **Preconditions:** Order `picked_up`.
- **Main flow:**
  1. Opens order detail.
  2. Taps "Edit settled amount."
  3. Same dialog as UC-P-19.
- **Alternates:** None.
- **Postconditions:** Settled amount updated.
- **Traces to:** §11.8

### UC-P-21 — Cancel an order (producer)
- **Actor:** Producer
- **Preconditions:** Order status `ordered`; batch not closed.
- **Main flow:**
  1. Opens order detail; taps "Cancel order."
  2. Enters reason; confirms.
  3. Order cancelled; stock released; buyer notified.
- **Alternates:**
  - A1: Batch already closed → cancel disabled.
- **Postconditions:** Order cancelled.
- **Traces to:** §6.10

### UC-P-22 — View producer dashboard
- **Actor:** Producer
- **Preconditions:** Producer role.
- **Main flow:**
  1. Opens Dashboard.
  2. Sees: needs attention cards, today's pickup, this week's summary, quick actions.
- **Alternates:**
  - A1: New producer, no products → welcome empty state with CTAs.
- **Postconditions:** None.
- **Traces to:** §6.11

### UC-P-23 — View my plan
- **Actor:** Producer
- **Preconditions:** Producer role.
- **Main flow:**
  1. Opens Settings → My plan.
  2. Sees effective tier, paid/sponsor-through dates, **active product listings** usage vs limit, per-product batch limit, and free vs elevated comparison table (including **per-product** media limits).
  3. Sees renewal / contact prompt when applicable.
- **Alternates:**
  - A1: Paid-through in past or within 14 days → prominent "contact admin" prompt.
  - A2: At active product cap → guidance to pause a listing, upgrade, or save draft / paused listings (§5.12.1).
- **Postconditions:** None.
- **Traces to:** §6.12, §5.12.1, §12.2

### UC-P-24 — Manage public profile branding
- **Actor:** Producer
- **Preconditions:** Producer role.
- **Main flow:**
  1. Opens Settings → Public profile.
  2. Edits slug (unique), tagline, uploads/replaces/removes logo and profile video.
  3. Previews public page.
- **Alternates:**
  - A1: Slug taken → validation error.
  - A2: Video over plan duration cap → rejected.
- **Postconditions:** `ProducerProfile` and linked `MediaUpload` rows updated.
- **Traces to:** §6.13, §5.18

### UC-P-25 — Rate buyer after transaction
- **Actor:** Producer
- **Preconditions:** Order `picked_up`; within rating window; producer has not yet rated this order.
- **Main flow:**
  1. Opens rate flow from producer order detail.
  2. Submits score and optional private feedback (same double-blind rules as UC-B-39).
  3. After reveal, sees buyer's rating on this order only.
- **Postconditions:** `OrderTrustRating` row exists; buyer badge may update.
- **Traces to:** §7.24, §5.19

### UC-P-26 — Delete or archive a batch
- **Actor:** Producer
- **Preconditions:** Batch belongs to producer's product; batch not already archived for archive path.
- **Main flow — delete:**
  1. Opens batch management (P11).
  2. When batch has **zero orders** and status is `scheduled`, `open`, or `cancelled`, **Delete batch** is shown.
  3. Confirms in dialog (§3.11) → `DELETE /api/batches/{id}` → batch row removed → navigates to product detail (P7).
- **Main flow — archive:**
  1. When delete is not allowed and batch is not archived, **Archive batch** is shown (batch has orders and/or terminal status `closed`, `ready`, or `picked_up`; `cancelled` with zero orders uses delete instead).
  2. Confirms in dialog → `POST /api/batches/{id}/archive` → `archived_at` set → navigates to product detail (P7).
  3. Batch no longer appears on producer batch lists or member buyable catalog; orders still reference batch id.
- **Alternates:**
  - A1: Delete not allowed (orders exist or status ineligible) → 422; UI offers archive when applicable.
  - A2: Archive not allowed (delete eligible or already archived) → 422.
- **Postconditions:** Batch deleted or archived per rules in §5.3.
- **Traces to:** §5.3, §6.5

### UC-P-28 — Stay within active product capacity limit
- **Actor:** Producer
- **Preconditions:** Producer role; `hasElevatedProducerLimits` determines free vs elevated cap from `SystemConfig` (§5.12.1).
- **Main flow:**
  1. Producer views **My plan** (P19) for current `active_count / active_limit`.
  2. While below cap, producer publishes a draft or unpauses a product → `Product.status = active`.
  3. At cap, **Publish** and **Unpause** are disabled in UI; API rejects with `producer_active_product_cap` (422).
- **Alternates:**
  - A1: At active cap → create draft (`POST /api/products` default) still allowed.
  - A2: At active cap → explicit **Save as paused** on create (`status: paused`) allowed (prep listing without an active slot).
  - A3: Paid-through or sponsor-through current → elevated cap (default 50 active) and paid-tier media limits apply.
  - A4: Producer pauses an active product → frees a slot; publish/unpause allowed again.
- **Postconditions:** Active product count never exceeds current limit (except admin override with reason).
- **Traces to:** §5.12.1, §6.3, §6.4

### UC-P-29 — Stay within per-product batch capacity limit
- **Actor:** Producer
- **Preconditions:** Producer owns the product; non-terminal batch cap from `SystemConfig` + `hasElevatedProducerLimits` (§5.12.1).
- **Main flow:**
  1. Producer creates batches (P9 single or P10 multi) on a product.
  2. While `non_terminal_count < limit`, create succeeds.
  3. At cap, further creates rejected with `producer_batch_cap` (422); UI shows cap copy.
- **Alternates:**
  - A1: Multi-batch create (P10) → per-row validation; invalid rows skipped with warnings; 422 if zero valid rows remain due to cap.
  - A2: Completing or cancelling a non-terminal batch frees a slot for new creates.
  - A3: Elevated limits → higher default cap (10 non-terminal per product vs 5 free).
- **Postconditions:** Per-product non-terminal batch count never exceeds current limit.
- **Traces to:** §5.12.1, §6.5

---

## Admin use cases

### UC-A-01 — Admin sign in
- **Actor:** Admin
- **Preconditions:** Admin account exists.
- **Main flow:**
  1. Navigates to `/admin/signin`.
  2. Authenticates.
  3. Admin role validated; session created; redirected to Triage.
- **Alternates:**
  - A1: Non-admin credentials → 403.
  - A2: No admin exists → seed script provides first admin.
- **Postconditions:** Admin session active.
- **Traces to:** §10, §13

### UC-A-02 — Review Triage
- **Actor:** Admin
- **Preconditions:** Logged in as admin.
- **Main flow:**
  1. Opens Triage (default landing).
  2. Sees open items: producer requests, disputes, past-due producers, trials ending (no product-review or flagged-review queue).
  3. Sees signals: bid collusion flags, queue cancel flags, job failures, SMS delivery alerts.
  4. Taps any item → management screen.
- **Alternates:** None.
- **Postconditions:** None.
- **Traces to:** §9.16

### UC-A-03 — Approve or deny a producer application
- **Actor:** Admin
- **Preconditions:** Pending request exists.
- **Main flow:**
  1. Opens Producer requests.
  2. Reviews application.
  3. Approves or denies with required reason.
  4. `AdminAction` logged; applicant notified by email.
- **Alternates:**
  - A1: Reason empty → blocked.
- **Postconditions:** Decision applied.
- **Traces to:** §9.1, §6.1

### UC-A-04 — Remove a member or producer
- **Actor:** Admin
- **Preconditions:** Target exists; not founder (founder cannot be removed).
- **Main flow:**
  1. Opens Users; selects target; "Remove."
  2. Enters required reason.
  3. Cascade applied per §9.2.
  4. `AdminAction` logged; target notified by email.
- **Alternates:**
  - A1: Target is founder → blocked.
- **Postconditions:** Target removed; cascades applied.
- **Traces to:** §9.2

### UC-A-21 — Revoke producer access
- **Actor:** Admin
- **Preconditions:** Target exists, is not removed, has `producer` role, is not founder.
- **Main flow:**
  1. Opens Users → user detail (A4); clicks "Revoke producer."
  2. Enters required reason and confirms.
  3. Producer cascade applied per §9.2 item 4 (§9.2.1).
  4. `producer` role removed; `member` role retained; admin/founder roles unchanged.
  5. `AdminAction` logged; target notified by email.
- **Alternates:**
  - A1: Target is founder → blocked (422).
  - A2: Target is not a producer → blocked (409).
  - A3: Reason empty or too short → blocked (422).
- **Postconditions:** Target is a member only (plus any admin role); producer inventory and in-flight sales cleared.
- **Traces to:** §9.2.1

### UC-A-05 — Promote or demote an admin
- **Actor:** Admin
- **Preconditions:** Target exists.
- **Main flow:**
  1. Opens Users; selects target.
  2. Promotes or demotes with required reason.
  3. `AdminAction` logged.
- **Alternates:**
  - A1: Target is founder → demote blocked.
  - A2: Target is last admin → demote blocked.
  - A3: Reason empty → blocked.
- **Postconditions:** Role updated.
- **Traces to:** §9.3, §10.6

### UC-A-06 — Transfer founder role
- **Actor:** Founder
- **Preconditions:** Target is an admin (not founder).
- **Main flow:**
  1. Opens Transfer founder role.
  2. Selects target; enters reason.
  3. Confirms in second step.
  4. Founder role moves; `AdminAction` logged; emails sent.
- **Alternates:**
  - A1: Target not admin → blocked.
  - A2: Second confirmation not given → no change.
- **Postconditions:** Founder role transferred.
- **Traces to:** §9.3.1, §10.4

### UC-A-07 — View all orders, batches, bids, queues, keyword alerts
- **Actor:** Admin
- **Preconditions:** Logged in.
- **Main flow:**
  1. Opens each admin view — read-only.
  2. Full pickup addresses visible; buyer ZIP on delivery orders.
- **Alternates:** None.
- **Postconditions:** None.
- **Traces to:** §9.4

### UC-A-08 — View the admin log
- **Actor:** Admin
- **Preconditions:** Logged in.
- **Main flow:**
  1. Opens Audit Log.
  2. Sees append-only list; filters.
- **Alternates:** None.
- **Postconditions:** None.
- **Traces to:** §9.5

### UC-A-09 — Cancel a batch (admin override)
- **Actor:** Admin
- **Preconditions:** Batch exists.
- **Main flow:**
  1. Opens batch from admin batches view.
  2. Clicks "Cancel batch"; enters reason.
  3. Cascade applied per §5.3.
  4. `AdminAction` logged; members and producer notified.
- **Alternates:**
  - A1: Batch already terminal → cancel unavailable.
- **Postconditions:** Batch cancelled.
- **Traces to:** §9.6, §5.3

### UC-A-10 — Remove product media
- **Actor:** Admin
- **Preconditions:** Media exists.
- **Main flow:**
  1. Opens product; views media.
  2. Removes item with required reason.
  3. `AdminAction` logged.
- **Alternates:**
  - A1: Reason empty → blocked.
- **Postconditions:** Media removed.
- **Traces to:** §9.7, §5.8

### UC-A-11 — Remove a payment QR code
- **Actor:** Admin
- **Preconditions:** QR exists.
- **Main flow:**
  1. Opens person profile.
  2. Removes QR with required reason.
  3. `AdminAction` logged.
- **Alternates:**
  - A1: Reason empty → blocked.
- **Postconditions:** QR soft-deleted.
- **Traces to:** §9.8, §5.9

### UC-A-12 — Manage producer plan
- **Actor:** Admin
- **Preconditions:** Target is producer.
- **Main flow:**
  1. Opens producer profile → Plan.
  2. Actions: set paid-through, set tier to paid, set tier to free.
  3. Reason required; `AdminAction` logged; SMS to producer.
- **Alternates:**
  - A1: Reason empty → blocked.
- **Postconditions:** Plan updated.
- **Traces to:** §9.9, §5.12

### UC-A-13 — Edit SystemConfig
- **Actor:** Founder (only)
- **Preconditions:** Founder role.
- **Main flow:**
  1. Opens Admin → Settings.
  2. Edits founder-configurable fields per §17.
  3. Saves; changes apply immediately (media caps apply to new uploads only).
  4. `AdminAction` logged.
- **Alternates:**
  - A1: Non-founder → 403.
- **Postconditions:** Config updated.
- **Traces to:** §9.10, §17

### UC-A-14 — View all skills wanted
- **Actor:** Admin
- **Preconditions:** Logged in.
- **Main flow:**
  1. Opens Skills wanted from admin nav.
  2. Sees all entries across producers — read-only.
- **Alternates:** None.
- **Postconditions:** None.
- **Traces to:** §9.11, §5.13

### UC-A-15 — Manage feedback
- **Actor:** Admin
- **Preconditions:** Logged in.
- **Main flow:**
  1. Opens Feedback.
  2. Filters by status.
  3. Per item: change status with reason; edit admin_note.
  4. Every change logs `AdminAction`.
- **Alternates:**
  - A1: Attempt to delete feedback → not available (only `declined` status).
- **Postconditions:** Feedback updated.
- **Traces to:** §9.12, §5.14

### UC-A-22 — Manage problem reports
- **Actor:** Admin
- **Preconditions:** Logged in as admin.
- **Main flow:**
  1. Opens **Problem reports** from admin nav (`/admin/problem-reports`).
  2. Filters by status (`open | investigating | resolved | closed`).
  3. Reviews report: submitter identity, description, optional page URL and user agent.
  4. Changes status or edits internal admin note — each action requires a reason.
  5. Each change logs `AdminAction` (`problem_report_moderation`). **No SMS** to member.
- **Alternates:**
  - A1: Non-admin → blocked (`requireAdmin`).
  - A2: Empty filter → all reports, newest first.
- **Postconditions:** Report updated; audit trail appended.
- **Traces to:** §9.12.1, §5.21

### UC-A-16 — Manage a dispute
- **Actor:** Admin
- **Preconditions:** Dispute exists.
- **Main flow:**
  1. Opens dispute.
  2. Views context (reporter, counterparty, order, note).
  3. Actions: set investigating, resolve, dismiss, mark no-show, cancel order.
  4. Each requires reason; `AdminAction` logged.
- **Alternates:**
  - A1: Attempt to reopen resolved dispute → blocked.
- **Postconditions:** Dispute state updated; associated actions applied.
- **Traces to:** §9.13

### UC-A-17 — Trust rating abuse queue (deferred)
- **Actor:** Admin
- **Preconditions:** None at launch.
- **Main flow:**
  1. Opens Moderation (A10).
  2. Sees placeholder: no trust-abuse queue at launch; disputes and void ratings (UC-A-20) cover enforcement.
- **Alternates:**
  - A1 (post-launch, optional): flagged bilateral ratings appear in queue for review per §18.
- **Postconditions:** None at launch.
- **Traces to:** §9.14, §18

### UC-A-20 — Void order trust ratings
- **Actor:** Admin
- **Preconditions:** Order has one or both `OrderTrustRating` rows; not already voided.
- **Main flow:**
  1. Opens admin order detail.
  2. Chooses void one or both ratings with required reason (fraud, harassment, shill pattern).
  3. Sets `voided_ts` on selected rows; excludes from badge math; `AdminAction` logged.
  4. Badge recompute job may update tiers (UC-S-18).
- **Alternates:**
  - A1: Reason empty → blocked.
- **Postconditions:** Voided ratings excluded from public badge aggregates; parties see order-level outcome per product rules.
- **Traces to:** §9.14, §5.19

### UC-A-18 — View transparency metrics
- **Actor:** Admin (and public)
- **Preconditions:** None.
- **Main flow:**
  1. Opens transparency panel.
  2. Sees last 90 days: applications, approval rate, median time-to-decision, counts.
- **Alternates:** None.
- **Postconditions:** None.
- **Traces to:** §9.15

### UC-A-19 — Review bid collusion and queue cancel flags
- **Actor:** Admin
- **Preconditions:** Flags exist.
- **Main flow:**
  1. Opens Triage → Signals.
  2. Views flagged bidder-producer pairs or queue-cancel patterns.
  3. Investigates (views bids, orders, queue events).
  4. Decides whether to warn, remove, or dismiss.
- **Alternates:**
  - A1: No flags → card hidden.
- **Postconditions:** Admin decision logged.
- **Traces to:** §9.16, §5.16

---

## System use cases

### UC-S-01 — Open scheduled batches (batch open job)
- **Trigger:** Every minute.
- **Main flow:**
  1. Finds batches where `status = scheduled` and `open_ts <= now`.
  2. Transitions to `status = open`.
  3. Fires keyword alerts for product name matching active keyword alerts.
  4. Fires product subscription notifications.
- **Alternates:**
  - A1: Batch cancelled before open → skip.
- **Postconditions:** Batch open; notifications fired.
- **Traces to:** §14, §5.3

### UC-S-02 — Close open batches (batch close job)
- **Trigger:** Every minute.
- **Main flow:**
  1. Finds batches where `status = open` and `close_ts <= now`.
  2. Transitions to `status = closed`.
- **Alternates:** None.
- **Postconditions:** Batch closed.
- **Traces to:** §14, §5.3

### UC-S-03 — Close bids at end time
- **Trigger:** Every minute.
- **Main flow:**
  1. Finds auctions where `status = open` and `ends_ts <= now`.
  2. Determines outcome: no bids → `closed`, no winner, stock released; highest below reserve → `closed`, no winner, stock released; highest ≥ reserve (or no reserve) → provisional winner, SMS with confirmation link.
  3. Sets `closed_ts`.
- **Alternates:**
  - A1: Bids after `ends_ts` already rejected at API; job only closes.
- **Postconditions:** Auction `closed`.
- **Traces to:** §14, §5.4

### UC-S-04 — Expire unconfirmed bid wins
- **Trigger:** Every 5 minutes.
- **Main flow:**
  1. Finds provisional winners past `confirm_window_hours`.
  2. Win lapses; next-highest bidder notified as provisional winner.
  3. If no further bidders, auction ends with no winner.
- **Alternates:**
  - A1: Winner confirmed → no-op.
- **Postconditions:** Provisional wins resolved.
- **Traces to:** §14, §5.4

### UC-S-05 — Promote queue entries on batch open
- **Trigger:** Batch open event (via UC-S-01).
- **Main flow:**
  1. For the opened batch's product, finds `waiting` queue entries.
  2. Specific-date entries matching the batch's pickup date promote first (FIFO).
  3. Then no-date entries promote FIFO.
  4. Up to `production_quantity` promotions.
  5. Each promotion creates an order (stock reserved); member notified by SMS.
- **Alternates:**
  - A1: Available quantity less than requested → skip entry (no partial promotion).
  - A2: Member cancels before promotion → skip.
- **Postconditions:** Orders created; queue entries `fulfilled`.
- **Traces to:** §14, §5.5

### UC-S-06 — Expire specific-date queue entries
- **Trigger:** Daily.
- **Main flow:**
  1. Finds queue entries with `target_date` and no matching batch created after 30 days.
  2. Sets status `expired`; notifies member.
- **Alternates:** None.
- **Postconditions:** Entry expired.
- **Traces to:** §14, §5.5

### UC-S-07 — Auto-confirm picked-up orders
- **Trigger:** Daily.
- **Main flow:**
  1. Finds orders in `ready` status where batch is `ready` and `order_auto_confirm_days` (default 7) have passed since `ready_actual_ts`.
  2. Sets order status `picked_up`; `picked_up_source = auto`.
  3. Batch may auto-transition to `picked_up` if all its orders are complete.
- **Alternates:**
  - A1: Either party already confirmed → skip.
- **Postconditions:** Order picked up.
- **Traces to:** §14, §5.16

### UC-S-08 — Match and send keyword alerts
- **Trigger:** Batch opening (via UC-S-01) and skills-wanted creation (synchronous). Product publish and draft create/edit do not trigger keyword alerts.
- **Main flow:**
  1. For each active KeywordAlert, check if keyword is a case-insensitive substring of product name or skill.
  2. Only for active records.
  3. Group matches per member per event.
  4. Apply rate limits (5/day keyword sub-limit; 10/day marketing).
  5. Digest beyond thresholds.
- **Alternates:**
  - A1: Member opted out of marketing → no alert.
  - A2: Alert paused → no alert.
- **Postconditions:** Alerts fired (or rate-limited).
- **Traces to:** §14, §5.6

### UC-S-09 — Match and send product subscription notifications
- **Trigger:** Batch opening.
- **Main flow:**
  1. For each active ProductSubscription, if a new batch opens for that product, notify.
  2. Counts toward 10/day marketing limit; digest beyond.
- **Alternates:**
  - A1: Member opted out → no notification.
- **Postconditions:** Notifications fired.
- **Traces to:** §14, §5.6

### UC-S-10 — Send pickup reminders
- **Trigger:** Daily, 8am per batch timezone.
- **Main flow:**
  1. Finds batches where `ready_actual_ts` is set and `pickup_window_start` is today.
  2. For each order in `ready` status on those batches, sends reminder SMS.
- **Alternates:**
  - A1: Batch cancelled before pickup morning → no reminder.
- **Postconditions:** Reminders sent.
- **Traces to:** §14, §8.2

### UC-S-11 — Send SMS notifications
- **Trigger:** Various events (see §8.2).
- **Main flow:**
  1. Notification service sends SMS via Twilio.
  2. Handles delivery receipts.
- **Alternates:**
  - A1: Delivery fails → retry with backoff; after threshold, log failure for Triage.
  - A2: `STOP` received → non-transactional suppressed.
- **Postconditions:** SMS delivered or failure logged.
- **Traces to:** §8

### UC-S-12 — Process image upload
- **Trigger:** MediaUpload `kind = image` confirmed after client resize.
- **Main flow:**
  1. Generates responsive variants (thumb, card, hero).
  2. Converts to AVIF + WebP.
  3. Strips EXIF again (defense in depth).
  4. Uploads to R2.
  5. Sets `status = ready`.
- **Alternates:**
  - A1: Processing failure → `failed`; retry; 3 consecutive → support nudge.
- **Postconditions:** Image ready.
- **Traces to:** §5.8, §14

### UC-S-13 — Process video upload (Mux)
- **Trigger:** Mux Direct Upload complete.
- **Main flow:**
  1. Mux transcodes to adaptive HLS.
  2. Poster frame generated.
  3. Webhook fires; system verifies duration ≤ tier cap.
  4. Stores video URL and poster URL; sets `status = ready`.
- **Alternates:**
  - A1: Duration > cap → asset rejected; `status = failed`; member notified.
  - A2: Transcode failure → `status = failed`.
- **Postconditions:** Video ready.
- **Traces to:** §5.8, §14

### UC-S-14 — Clean up orphaned uploads
- **Trigger:** Daily.
- **Main flow:**
  1. Finds MediaUpload rows not attached within 24h.
  2. Deletes from R2 / Mux; marks `orphaned`.
- **Alternates:** None.
- **Postconditions:** Orphans cleaned.
- **Traces to:** §5.8, §14

### UC-S-15 — Check producer plan expiry and cap LIFO pause
- **Trigger:** Daily, midnight.
- **Main flow:**
  1. For each producer, computes effective tier and `hasElevatedProducerLimits`.
  2. When elevated limits **lapse** (`paid_through_ts` past and `sponsor_through_ts` not current, or equivalent admin downgrade) and `active_count > producer_free_max_active_products`, pauses excess **active** products **LIFO** (newest `created_ts` first) until within free cap; logs `producer_cap_lifo_pause` `AdminAction`; sends transactional SMS with count paused and link to My plan.
  3. For each ProducerPlan with `tier = paid`, if `paid_through_ts` passed since last check → "plan expired" SMS.
  4. If paid-through within 14 days → "plan expiring soon" SMS.
- **Alternates:**
  - A1: Plan renewed or sponsor-through extended before lapse → no LIFO pause; no expiry SMS.
  - A2: Initial Phase 1 enforcement over free cap without a lapse event → LIFO **not** run (manual / voluntary pause only).
- **Postconditions:** Producers notified; post-lapse active count ≤ free limit when LIFO ran.
- **Traces to:** §5.12, §5.12.1, §14

### UC-S-16 — Compute bid collusion and queue cancel flags
- **Trigger:** Daily.
- **Main flow:**
  1. For bid collusion: find bidder-producer pairs where bidder won ≥3 bids from the same producer and ≥2 of those resulted in cancelled or never-picked-up orders.
  2. For queue cancel: find members who joined/cancelled the same product's queue ≥3 times in 30 days.
  3. Create flags for Triage.
- **Alternates:** None.
- **Postconditions:** Flags visible in Triage.
- **Traces to:** §14, §5.16

### UC-S-17 — Reset keyword alert daily counters
- **Trigger:** Daily, midnight.
- **Main flow:**
  1. Resets per-member keyword alert daily counters.
- **Alternates:** None.
- **Postconditions:** Counters reset.
- **Traces to:** §14, §8.4

### UC-S-18 — Recompute trust badge tiers
- **Trigger:** Daily job (and optionally on-demand after rating window close batch).
- **Main flow:**
  1. Aggregates weighted `OrderTrustRating` rows per person (mutual = 1.0, one-sided = 0.5).
  2. Updates `Person.trust_badge_tier` and `trust_badge_updated_ts` per §5.19 thresholds.
- **Postconditions:** Badges reflect latest eligible ratings.
- **Traces to:** §5.19, §14

---

**End of Part 1: Actor Use Cases.**

Part 2a (System Constraint Use Cases — data integrity, state transitions, business logic, validation) follows in the next message.

# Use Case Inventory — Community Food Cooperative v1.16

**Part 2a: System Constraint Use Cases (Data Integrity, State Transitions, Business Logic, Validation)**

Each constraint use case describes what the system must **prevent** — invalid states, invalid transitions, invalid data. These become test cases directly.

**Format:**
- **Actor:** System
- **Trigger:** The attempted action that would violate the constraint
- **Rule:** What must be enforced
- **Expected behavior:** Reject with error / rollback / specific message
- **Traces to:** Spec section and specific design decision item

---

## Category 1: Data Integrity Constraints

### UC-SC-01 — Reject order with non-existent member
- **Actor:** System
- **Trigger:** `POST /orders` with `member_id` that doesn't exist or isn't a member
- **Rule:** Orders must reference a valid member.
- **Expected behavior:** 400/404; no order created.
- **Traces to:** §5.2, V1

### UC-SC-02 — Reject order with non-existent producer
- **Actor:** System
- **Trigger:** `POST /orders` with `producer_id` that doesn't exist or isn't a producer
- **Rule:** Orders must reference a valid producer.
- **Expected behavior:** 400/404; no order created.
- **Traces to:** §5.2

### UC-SC-03 — Reject order with non-existent batch
- **Actor:** System
- **Trigger:** `POST /orders` with `batch_id` that doesn't exist
- **Rule:** Orders must reference a valid batch.
- **Expected behavior:** 400/404; no order created.
- **Traces to:** §5.2, R12

### UC-SC-04 — Reject order when batch is not open
- **Actor:** System
- **Trigger:** `POST /orders` with `batch_id` where `batch.status != open`
- **Rule:** Orders can only be placed on open batches.
- **Expected behavior:** 409 Conflict; message "This batch is not open for orders."; no order created.
- **Traces to:** §5.2, §5.3

### UC-SC-05 — Reject order when batch has no available quantity
- **Actor:** System
- **Trigger:** `POST /orders` with `batch_id` where `available_quantity = 0` (capped batch)
- **Rule:** Orders cannot be placed on sold-out batches.
- **Expected behavior:** 409 Conflict; message "This batch is sold out. Queue for the next batch or choose a different date."; no order created.
- **Traces to:** §5.2, §5.3, R2, R9

### UC-SC-06 — Reject order when product doesn't belong to producer
- **Actor:** System
- **Trigger:** `POST /orders` with `product_id` from producer A but `batch_id` from producer B
- **Rule:** The product must belong to the same producer as the batch.
- **Expected behavior:** 400; no order created.
- **Traces to:** §5.2

### UC-SC-07 — Reject pickup location that doesn't belong to producer
- **Actor:** System
- **Trigger:** `POST /batches` with `pickup_location_id` belonging to a different producer
- **Rule:** A batch can only reference a pickup location owned by the same producer.
- **Expected behavior:** 400; batch not created.
- **Traces to:** §5.2, §5.10

### UC-SC-08 — Reject OrderItem with product not in batch
- **Actor:** System
- **Trigger:** `POST /orders` with an `OrderItem.product_id` that doesn't match the batch's product
- **Rule:** All order items must be for the batch's product **on that order**. Vendor cart checkout creates **multiple orders** (one per batch); each order still satisfies this rule. Model A multi-product cart does **not** violate UC-SC-08.
- **Expected behavior:** 400; no order created.
- **Traces to:** §5.2, §5.23

### UC-SC-09 — Reject duplicate Role row
- **Actor:** System
- **Trigger:** `INSERT INTO role` with existing `(person_id, role)` pair
- **Rule:** A person cannot have the same role twice.
- **Expected behavior:** 409 Conflict (DB unique constraint); no row inserted.
- **Traces to:** §5.2

### UC-SC-10 — Reject duplicate FeedbackVote
- **Actor:** System
- **Trigger:** `POST /feedback/{id}/vote` when a vote already exists for this member on this item
- **Rule:** One vote per member per feedback item.
- **Expected behavior:** 409 Conflict; no vote created.
- **Traces to:** §5.14

### UC-SC-11 — Reject duplicate KeywordAlert
- **Actor:** System
- **Trigger:** `POST /settings/keywords` with a keyword that already exists for this member
- **Rule:** A member cannot have duplicate keywords.
- **Expected behavior:** 409 Conflict; suggest editing the existing keyword instead.
- **Traces to:** §5.6

### UC-SC-12 — Reject PaymentQR beyond max_qrs_per_person
- **Actor:** System
- **Trigger:** `POST /settings/qr` when the member already has `max_qrs_per_person` active QRs
- **Rule:** Max 10 QRs per person (configurable).
- **Expected behavior:** 409 Conflict; message "You've reached the maximum of 10 QR codes. Remove one before adding another."
- **Traces to:** §5.9, §17

### UC-SC-13 — Reject order if member has another pending order for same batch
- **Actor:** System
- **Trigger:** `POST /orders` when member already has an `ordered` or `ready` order for the same batch
- **Rule:** One active order per member per batch. (Member can order from different batches, or re-order after the first order is picked up.)
- **Expected behavior:** 409 Conflict; message "You already have an active order for this batch."
- **Traces to:** §5.2

### UC-SC-14 — Reject queue entry when member already queued for same product
- **Actor:** System
- **Trigger:** `POST /queue` when member already has a `waiting` or `notified` entry for the same product
- **Rule:** One active queue entry per member per product.
- **Expected behavior:** 409 Conflict; show current entry.
- **Traces to:** §5.5

---

## Category 2: State Transition Constraints

### UC-SC-15 — Reject order state transition that skips steps
- **Actor:** System
- **Trigger:** Attempting to set `Order.status` from `ordered` directly to `picked_up`
- **Rule:** Valid transitions: `ordered → ready → picked_up`; `ordered → cancelled`; `ready → cancelled`; `ready → picked_up`. `picked_up` and `cancelled` are terminal.
- **Expected behavior:** 422 Unprocessable; no status change.
- **Traces to:** §5.2, R8

### UC-SC-16 — Reject batch state transition that skips steps
- **Actor:** System
- **Trigger:** Attempting `scheduled → ready` without `open` and `closed`
- **Rule:** Valid transitions per §5.3.
- **Expected behavior:** 422; no status change.
- **Traces to:** §5.3, R34

### UC-SC-17 — Reject bid state transition that skips steps
- **Actor:** System
- **Trigger:** Attempting `open → won` without `closed`
- **Rule:** Bid must close before a winner is determined.
- **Expected behavior:** 422; no status change.
- **Traces to:** §5.4

### UC-SC-18 — Reject status change on terminal order
- **Actor:** System
- **Trigger:** Attempting to change `Order.status` when it's `picked_up` or `cancelled`
- **Rule:** Terminal states cannot be transitioned.
- **Expected behavior:** 422; no change.
- **Traces to:** §5.2, R8

### UC-SC-19 — Reject batch mode change after batch opens
- **Actor:** System
- **Trigger:** `PATCH /batches/{id}` with a different `mode` when `status != scheduled`
- **Rule:** Mode is immutable after open.
- **Expected behavior:** 422; message "Batch mode cannot be changed after the batch opens. Cancel and recreate to change."
- **Traces to:** §5.3, R8

### UC-SC-20 — Reject batch status change when batch is terminal
- **Actor:** System
- **Trigger:** Attempting to transition `cancelled` or `picked_up` batch to another status
- **Rule:** `cancelled` and `picked_up` are terminal.
- **Expected behavior:** 422; no change.
- **Traces to:** §5.3

### UC-SC-21 — Reject reopening of resolved dispute
- **Actor:** System
- **Trigger:** `POST /admin/disputes/{id}/reopen` when dispute status is `resolved` or `dismissed`
- **Rule:** Resolved disputes cannot be reopened.
- **Expected behavior:** 422; no change.
- **Traces to:** §9.13

### UC-SC-22 — Reject edit of feedback after 24h or after status change
- **Actor:** System
- **Trigger:** `PATCH /feedback/{id}` when >24h since creation or `status != open`
- **Rule:** Edit window is 24h, only while `open`.
- **Expected behavior:** 422; message "Feedback can only be edited within 24 hours and before it's been reviewed."
- **Traces to:** §5.14

---

## Category 3: Business Logic Constraints

### UC-SC-23 — Reject buy-now when bid has active bids
- **Actor:** System
- **Trigger:** `POST /orders` with `sale_channel = buy_now` on a batch whose bid has `active` bids
- **Rule:** Buy-now and trade are unavailable while bids are active.
- **Expected behavior:** 409 Conflict; message "A bid is in progress for this batch. You can bid instead or choose a different batch."
- **Traces to:** §5.4, §11.1

### UC-SC-24 — Reject trade when bid has active bids
- **Actor:** System
- **Trigger:** `POST /orders` with `sale_channel = trade` on a batch whose bid has `active` bids
- **Rule:** Same as UC-SC-23.
- **Expected behavior:** 409 Conflict.
- **Traces to:** §5.4, §11.1

### UC-SC-25 — Reject bid amount below current high + minimum increment
- **Actor:** System
- **Trigger:** `POST /bids` with `amount_cents < current_high + $1.00`
- **Rule:** Minimum bid increment is $1.00 (configurable).
- **Expected behavior:** 409 Conflict; message "Bids must be at least $X.XX. Current high is $Y.YY."
- **Traces to:** §5.4, §11.5

### UC-SC-26 — Reject bid below reserve
- **Actor:** System
- **Trigger:** `POST /bids` with amount < `reserve_cents` (when set and no bids yet)
- **Rule:** First bid must meet or exceed reserve.
- **Expected behavior:** 409 Conflict; message "This bid is below the reserve price. The producer set a minimum of $X.XX."
- **Traces to:** §5.4

### UC-SC-27 — Reject bid after ends_ts
- **Actor:** System
- **Trigger:** `POST /bids` when `now > auction.ends_ts`
- **Rule:** Bids after `ends_ts` are rejected regardless of auction status.
- **Expected behavior:** 409 Conflict; message "This bid has ended."
- **Traces to:** §5.4, R14

### UC-SC-28 — Reject bid creation when `ends_ts + confirm_window > batch.close_ts`
- **Actor:** System
- **Trigger:** `POST /auctions` where `ends_ts + confirm_window_hours > batch.close_ts`
- **Rule:** Confirmation window must fit before batch close.
- **Expected behavior:** 422; message "The bid must end at least [N] hours before the batch closes."
- **Traces to:** §5.4, T5/T6, V6

### UC-SC-29 — Reject bid creation on made_to_order batch
- **Actor:** System
- **Trigger:** `POST /auctions` where `batch.mode = made_to_order`
- **Rule:** Bids only on `batch` mode batches. Food products: producers should not create food batch auctions (UI hidden); API does **not** reject `grouping = food` in v1.17.
- **Expected behavior:** 422; message "Bids are not available on made-to-order batches."
- **Traces to:** §5.4, §5.22, R25

### UC-SC-30 — Reject bid creation when batch has existing open bid
- **Actor:** System
- **Trigger:** `POST /auctions` when an open bid already exists on the batch
- **Rule:** One open bid per batch.
- **Expected behavior:** 409 Conflict.
- **Traces to:** §5.4

### UC-SC-31 — Reject bid quantity exceeding batch available quantity
- **Actor:** System
- **Trigger:** `POST /auctions` with `quantity > batch.available_quantity`
- **Rule:** Bid quantity cannot exceed available stock.
- **Expected behavior:** 422; message "Quantity exceeds available stock (X available)."
- **Traces to:** §5.4, S7

### UC-SC-32 — Reject queue entry on uncapped made_to_order batch
- **Actor:** System
- **Trigger:** `POST /queue` when `batch.mode = made_to_order` and `production_quantity = null`
- **Rule:** Queue is only for capped batches (order directly on uncapped made_to_order).
- **Expected behavior:** 422; message "This product is always available. Order directly."
- **Traces to:** §5.5, R6

### UC-SC-33 — Reject delivery fulfillment when member ZIP not in effective list
- **Actor:** System
- **Trigger:** `POST /orders` with `fulfillment_method = delivery` and member ZIP not in the batch's effective ZIP list
- **Rule:** Delivery eligibility requires member ZIP in effective list.
- **Expected behavior:** 422; message "Delivery is not available to your ZIP. Please choose pickup."
- **Traces to:** §5.11, Q1/A'

### UC-SC-34 — Reject mixed fulfillment in one order
- **Actor:** System
- **Trigger:** `POST /orders` with items that are not all delivery-eligible, but `fulfillment_method = delivery`
- **Rule:** Single fulfillment method per order; all items must be delivery-eligible for delivery.
- **Expected behavior:** 422; message "All items in your order must be eligible for delivery."
- **Traces to:** §5.11

### UC-SC-35 — Reject trade order with no skills-wanted entries
- **Actor:** System
- **Trigger:** `POST /orders` with `sale_channel = trade` and no `OrderSkillWanted` rows
- **Rule:** Skills-wanted trades must reference at least one entry. (Product-level trades via the trade channel don't require skill references — this constraint applies only to the skills-wanted trade flow.)
- **Expected behavior:** 422; message "Select at least one skill to offer a trade."
- **Traces to:** §5.13, §7.8

### UC-SC-36 — Reject multi-skill trade spanning multiple producers
- **Actor:** System
- **Trigger:** `POST /orders` with `OrderSkillWanted` rows from different producers
- **Rule:** Multi-skill trades must reference entries from one producer.
- **Expected behavior:** 422; message "Select skills from one producer at a time."
- **Traces to:** §5.13

### UC-SC-37 — Reject feedback vote beyond daily limit
- **Actor:** System
- **Trigger:** `POST /feedback/{id}/vote` when member has cast `feedback_vote_daily_limit` (20) votes today
- **Rule:** 20 votes/day per member.
- **Expected behavior:** 429 Too Many Requests; message "You've reached your daily limit of 20 votes. Try again tomorrow."
- **Traces to:** §5.14, §5.16

### UC-SC-38 — Reject feedback vote on declined item
- **Actor:** System
- **Trigger:** `POST /feedback/{id}/vote` when `feedback.status = declined`
- **Rule:** Declined items cannot be voted on.
- **Expected behavior:** 422; message "This suggestion has been declined."
- **Traces to:** §5.14

### UC-SC-39 — Reject feedback edit after 24h
- **Actor:** System
- **Trigger:** `PATCH /feedback/{id}` when `now - created_ts > 24h`
- **Rule:** 24h edit window.
- **Expected behavior:** 422; no change.
- **Traces to:** §5.14

### UC-SC-40 — Reject keyword alerts beyond per-member cap
- **Actor:** System
- **Trigger:** `POST /settings/keywords` when member has 20 active keywords
- **Rule:** Max 20 keywords per member (configurable).
- **Expected behavior:** 422; message "You've reached the maximum of 20 keyword alerts."
- **Traces to:** §5.6

### UC-SC-41 — Reject bidder bidding on own producer's product
- **Actor:** System
- **Trigger:** `POST /bids` when member is the same person as the producer (same `person_id` with `producer` role and owns the batch)
- **Rule:** A producer cannot bid on their own product.
- **Expected behavior:** 403 Forbidden; message "You cannot bid on your own product."
- **Traces to:** §5.4

### UC-SC-42 — Reject double-bid in same auction
- **Actor:** System
- **Trigger:** `POST /bids` when member already has an `active` bid and is placing another (supersede is allowed, but explicit re-bid must replace)
- **Rule:** A member can have one active bid per auction; a new bid supersedes the old.
- **Expected behavior:** Previous bid → `lost`; new bid `active`. No error (supersede is normal).
- **Traces to:** §5.4

### UC-SC-43 — Reject batch creation with invalid close-time ordering
- **Actor:** System
- **Trigger:** `POST /batches` where `close_ts ≤ open_ts` or `ready_ts ≤ close_ts` or `pickup_window_start ≤ ready_ts`
- **Rule:** Time ordering must be valid.
- **Expected behavior:** 422; specific field error.
- **Traces to:** §5.3, R27

### UC-SC-44 — Reject batch creation if derived close-time is in the past
- **Actor:** System
- **Trigger:** `POST /batches` where the close-time pattern derives a `close_ts < now`
- **Rule:** Batches cannot be created with closed windows.
- **Expected behavior:** 422; message "The close time would be in the past. Pick a later pickup date or adjust the close-time pattern."
- **Traces to:** §5.3, R1

### UC-SC-45 — Reject batch creation if pickup window start is in the past
- **Actor:** System
- **Trigger:** `POST /batches` where `pickup_window_start < now`
- **Rule:** Pickup window must be in the future.
- **Expected behavior:** 422; message "Pickup must be in the future."
- **Traces to:** §5.3, R28

### UC-SC-46 — Reject queue promotion with insufficient quantity
- **Actor:** System
- **Trigger:** Queue promotion where requested quantity > remaining `available_quantity`
- **Rule:** Entries are skipped if they cannot be fully fulfilled (no partial promotion).
- **Expected behavior:** Entry remains `waiting`; next entry considered.
- **Traces to:** §5.5, V7

### UC-SC-47 — Reject member removal attempt by non-admin
- **Actor:** System
- **Trigger:** `POST /admin/users/{id}/remove` from a non-admin
- **Rule:** Only admins can remove users.
- **Expected behavior:** 403 Forbidden.
- **Traces to:** §9.2, §10

### UC-SC-48 — Reject last admin demotion
- **Actor:** System
- **Trigger:** `POST /admin/users/{id}/demote` when target is the last admin
- **Rule:** Last admin cannot be demoted.
- **Expected behavior:** 422; message "Cannot demote the last admin. Promote another admin first."
- **Traces to:** §9.3, §10.6

### UC-SC-49 — Reject founder demotion
- **Actor:** System
- **Trigger:** `POST /admin/users/{id}/demote` when target is the founder
- **Rule:** Founder cannot be demoted.
- **Expected behavior:** 422; message "The founder cannot be demoted."
- **Traces to:** §9.3, §10.4

### UC-SC-131 — Reject founder producer revocation
- **Actor:** System
- **Trigger:** `POST /admin/users/{id}/revoke-producer` when target is the founder
- **Rule:** Founder cannot have producer access revoked separately.
- **Expected behavior:** 422; message "The founder cannot have producer access revoked separately."
- **Traces to:** §9.2.1, §10.4

---

## Category 4: Validation Constraints

### UC-SC-50 — Reject product with size_value ≤ 0
- **Actor:** System
- **Trigger:** `POST /products` with `size_value ≤ 0`
- **Rule:** Size must be > 0.
- **Expected behavior:** 422; field error.
- **Traces to:** §5.2

### UC-SC-51 — Reject product with invalid size_unit
- **Actor:** System
- **Trigger:** `POST /products` with a `size_unit` not in the enum
- **Rule:** Unit must be one of the enum values.
- **Expected behavior:** 422; field error.
- **Traces to:** §5.2

### UC-SC-52 — Reject product with size_unit=other and no note
- **Actor:** System
- **Trigger:** `POST /products` with `size_unit = other` and `size_unit_note` empty
- **Rule:** `other` requires a note.
- **Expected behavior:** 422; field error.
- **Traces to:** §5.2

### UC-SC-53 — Reject product with no channel enabled
- **Actor:** System
- **Trigger:** `POST /products` where buy_now price is null, trade not accepted, and auction channel not enabled
- **Rule:** At least one channel (buy_now, auction, trade) must be enabled.
- **Expected behavior:** 422; message "A product must have at least one sale channel (buy now price, trade accepted, or bid-enabled)."
- **Traces to:** §5.2

### UC-SC-54 — Reject invalid US ZIP format
- **Actor:** System
- **Trigger:** `POST /settings/profile` or `POST /pickup-locations` with ZIP not matching 5-digit US format
- **Rule:** US ZIPs only (5 digits).
- **Expected behavior:** 422; field error "Enter a 5-digit ZIP code."
- **Traces to:** §5.2

### UC-SC-55 — Reject invalid US state code
- **Actor:** System
- **Trigger:** `POST /pickup-locations` with state not a valid 2-letter US code
- **Rule:** State must be a 2-letter uppercase US state abbreviation.
- **Expected behavior:** 422; field error.
- **Traces to:** §5.2

### UC-SC-56 — Reject pickup location with missing required fields
- **Actor:** System
- **Trigger:** `POST /pickup-locations` missing street, city, state, or ZIP
- **Rule:** All required address fields must be present.
- **Expected behavior:** 422; per-field errors.
- **Traces to:** §5.10

### UC-SC-57 — Reject batch with invalid production_quantity
- **Actor:** System
- **Trigger:** `POST /batches` with `production_quantity ≤ 0` for `batch` mode or `production_quantity < 0` for `made_to_order`
- **Rule:** Production quantity must be positive for `batch` mode; non-negative for `made_to_order` (or null).
- **Expected behavior:** 422; field error.
- **Traces to:** §5.3

### UC-SC-58 — Reject bid quantity < 1
- **Actor:** System
- **Trigger:** `POST /auctions` with `quantity < 1`
- **Rule:** Bid lot quantity ≥ 1.
- **Expected behavior:** 422.
- **Traces to:** §5.4, S12

### UC-SC-59 — Reject negative reserve
- **Actor:** System
- **Trigger:** `POST /auctions` with `reserve_cents < 0`
- **Rule:** Reserve must be ≥ 0 or null.
- **Expected behavior:** 422.
- **Traces to:** §5.4

### UC-SC-60 — Reject bid amount < 1 cent
- **Actor:** System
- **Trigger:** `POST /bids` with `amount_cents < 1`
- **Rule:** Bids must be at least 1 cent.
- **Expected behavior:** 422.
- **Traces to:** §5.4

### UC-SC-61 — Reject invalid confirm_window_hours
- **Actor:** System
- **Trigger:** `POST /auctions` with `confirm_window_hours` outside allowed range
- **Rule:** Must be between `auction_min_confirm_window_hours` (1) and `auction_confirm_window_hours_default` (24).
- **Expected behavior:** 422; message "Confirmation window must be between 1 and 24 hours."
- **Traces to:** §5.4, V6

### UC-SC-62 — Reject pickup location soft-delete with active batches
- **Actor:** System
- **Trigger:** `DELETE /pickup-locations/{id}` when active batches reference it
- **Rule:** Cannot delete a location used by active batches.
- **Expected behavior:** 409 Conflict; list of affected batches.
- **Traces to:** §5.10, V29

### UC-SC-63 — Reject product delete with active batches
- **Actor:** System
- **Trigger:** `DELETE /products/{id}` when active batches exist
- **Rule:** Must cancel batches first, or pause product.
- **Expected behavior:** 409 Conflict.
- **Traces to:** §6.4

### UC-SC-64 — Reject image upload beyond tier cap
- **Actor:** System
- **Trigger:** `POST /media/images` when product already has `max_images` images
- **Rule:** Per-product image cap from `SystemConfig` (6 free / 12 paid).
- **Expected behavior:** 422; message "Image limit reached. Upgrade to add more."
- **Traces to:** §5.8

### UC-SC-65 — Reject video upload beyond tier cap
- **Actor:** System
- **Trigger:** `POST /media/videos` when product already has `max_videos` videos
- **Rule:** Per-product video cap.
- **Expected behavior:** 422.
- **Traces to:** §5.8

### UC-SC-66 — Reject video exceeding tier duration cap
- **Actor:** System
- **Trigger:** Video duration (after Mux ingest) > tier cap (60s free / 180s paid)
- **Rule:** Duration cap.
- **Expected behavior:** MediaUpload `status = failed`; vendor notified.
- **Traces to:** §5.8

### UC-SC-67 — Reject image exceeding processed size cap
- **Actor:** System
- **Trigger:** Processed image > `max_processed_image_bytes` (8 MB)
- **Rule:** Max 8 MB processed.
- **Expected behavior:** 422.
- **Traces to:** §5.8

### UC-SC-68 — Reject QR exceeding processed size cap
- **Actor:** System
- **Trigger:** Processed QR > `max_processed_qr_bytes` (2 MB)
- **Rule:** Max 2 MB processed.
- **Expected behavior:** 422.
- **Traces to:** §5.9

### UC-SC-69 — Reject keyword that is empty
- **Actor:** System
- **Trigger:** `POST /settings/keywords` with empty or whitespace-only keyword
- **Rule:** Keyword must be non-empty.
- **Expected behavior:** 422.
- **Traces to:** §5.6

### UC-SC-70 — Reject feedback with empty title
- **Actor:** System
- **Trigger:** `POST /feedback` with empty title
- **Rule:** Title required.
- **Expected behavior:** 422.
- **Traces to:** §5.14

### UC-SC-71 — Reject feedback title exceeding 140 chars
- **Actor:** System
- **Trigger:** `POST /feedback` with title > 140 chars
- **Rule:** Title max 140.
- **Expected behavior:** 422.
- **Traces to:** §5.14

### UC-SC-72 — Reject skills-wanted description exceeding 300 chars
- **Actor:** System
- **Trigger:** `POST /skills-wanted` with description > 300 chars
- **Rule:** Description max 300.
- **Expected behavior:** 422.
- **Traces to:** §5.13

### UC-SC-73 — Reject invalid PaymentQR platform
- **Actor:** System
- **Trigger:** `POST /settings/qr` with platform not in enum
- **Rule:** Must be one of `venmo | cashapp | paypal | monero | bitcoin | other`.
- **Expected behavior:** 422.
- **Traces to:** §5.9

### UC-SC-74 — Reject PaymentQR handle exceeding 100 chars
- **Actor:** System
- **Trigger:** `POST /settings/qr` with handle > 100 chars
- **Rule:** Handle max 100.
- **Expected behavior:** 422.
- **Traces to:** §5.9

### UC-SC-75 — Reject feedback vote exceeding rate limit
- **Actor:** System
- **Trigger:** `POST /feedback/{id}/vote` when daily count = 20
- **Rule:** 20 votes/day.
- **Expected behavior:** 429; no vote.
- **Traces to:** §5.14

### UC-SC-76 — Reject invalid batch mode value
- **Actor:** System
- **Trigger:** `POST /batches` with `mode` not in `{batch, made_to_order}`
- **Rule:** Mode must be one of the two.
- **Expected behavior:** 422.
- **Traces to:** §5.3

### UC-SC-77 — Reject invalid order status value
- **Actor:** System
- **Trigger:** `PATCH /orders/{id}` with status not in enum
- **Rule:** Status must be one of `{ordered, ready, picked_up, cancelled}`.
- **Expected behavior:** 422.
- **Traces to:** §5.2

### UC-SC-78 — Reject invalid fulfillment_method
- **Actor:** System
- **Trigger:** `POST /orders` with `fulfillment_method` not in `{pickup, delivery}`
- **Rule:** Must be one of the two.
- **Expected behavior:** 422.
- **Traces to:** §5.2

---

**End of Part 2a: System Constraint Use Cases (Data Integrity, State Transitions, Business Logic, Validation).**

Part 2b (System Constraint Use Cases — Authorization, Concurrency, Rate Limit, Time-Based) follows in the next message.

# Use Case Inventory — Community Food Cooperative v1.16

**Part 2b: System Constraint Use Cases (Authorization, Concurrency, Rate Limit, Time-Based)**

Each constraint use case describes what the system must **prevent**. These become test cases directly.

---

## Category 5: Authorization Constraints

### UC-SC-79 — Reject access to another member's order
- **Actor:** System
- **Trigger:** `GET /me/orders/{ref}` where the order's `member_id` != authenticated user's `person_id`
- **Rule:** Members can only view their own orders.
- **Expected behavior:** 403 Forbidden (or 404 to avoid leaking existence); no data returned.
- **Traces to:** §9.4, S15

### UC-SC-80 — Reject producer editing another producer's product
- **Actor:** System
- **Trigger:** `PATCH /products/{id}` where the product's `producer_id` != authenticated producer's `person_id`
- **Rule:** Producers can only edit their own products.
- **Expected behavior:** 403 Forbidden.
- **Traces to:** §6.4

### UC-SC-81 — Reject member editing another member's feedback
- **Actor:** System
- **Trigger:** `PATCH /feedback/{id}` where `feedback.person_id` != authenticated user's `person_id`
- **Rule:** Only the submitter can edit their feedback.
- **Expected behavior:** 403 Forbidden.
- **Traces to:** §5.14

### UC-SC-82 — Reject non-founder editing SystemConfig
- **Actor:** System
- **Trigger:** `PATCH /admin/settings` from a non-founder
- **Rule:** Only the founder can edit `SystemConfig`.
- **Expected behavior:** 403 Forbidden.
- **Traces to:** §9.10, §10.4

### UC-SC-83 — Reject non-admin accessing admin routes
- **Actor:** System
- **Trigger:** Any request to `/admin/*` from a non-admin
- **Rule:** Admin routes require `admin` role.
- **Expected behavior:** 403 Forbidden; redirect to sign in.
- **Traces to:** §10

### UC-SC-84 — Reject last admin demotion (authorization)
- **Actor:** System
- **Trigger:** `POST /admin/users/{id}/demote` when target is the last admin
- **Rule:** Last admin cannot be demoted.
- **Expected behavior:** 422; no change.
- **Traces to:** §9.3, §10.6

### UC-SC-85 — Reject founder demotion (authorization)
- **Actor:** System
- **Trigger:** `POST /admin/users/{id}/demote` when target is the founder
- **Rule:** Founder cannot be demoted by anyone.
- **Expected behavior:** 422; no change.
- **Traces to:** §9.3, §10.4

### UC-SC-86 — Reject founder self-removal
- **Actor:** System
- **Trigger:** `POST /admin/users/{id}/remove` when target is the founder and the request is from the founder
- **Rule:** Founder cannot remove their own account; must transfer founder role first.
- **Expected behavior:** 422; message "Transfer the founder role to another admin before removing your account."
- **Traces to:** §9.2, §10.4

### UC-SC-87 — Reject non-admin removing users
- **Actor:** System
- **Trigger:** `POST /admin/users/{id}/remove` from a non-admin
- **Rule:** Only admins can remove users.
- **Expected behavior:** 403 Forbidden.
- **Traces to:** §9.2

### UC-SC-88 — Reject producer editing another producer's skills-wanted entries
- **Actor:** System
- **Trigger:** `PATCH /skills-wanted/{id}` where `skill_wanted.producer_id` != authenticated producer's `person_id`
- **Rule:** Producers can only edit their own skills-wanted entries.
- **Expected behavior:** 403 Forbidden.
- **Traces to:** §5.13

### UC-SC-89 — Reject member voting twice on the same feedback item
- **Actor:** System
- **Trigger:** `POST /feedback/{id}/vote` when a vote already exists for this member on this item
- **Rule:** One vote per member per item.
- **Expected behavior:** 409 Conflict; no duplicate vote.
- **Traces to:** §5.14

### UC-SC-90 — Reject member accepting an order they don't own
- **Actor:** System
- **Trigger:** `POST /orders/{ref}/confirm-receipt` when order's `member_id` != authenticated user's `person_id`
- **Rule:** Only the order's member can confirm receipt.
- **Expected behavior:** 403 Forbidden.
- **Traces to:** §7.12

### UC-SC-91 — Reject bidder confirming a win for someone else
- **Actor:** System
- **Trigger:** `POST /auctions/{id}/confirm` when the auction's `winning_bid_id` doesn't belong to the authenticated member
- **Rule:** Only the provisional winner can confirm.
- **Expected behavior:** 403 Forbidden.
- **Traces to:** §5.4

### UC-SC-92 — Reject producer viewing another producer's orders
- **Actor:** System
- **Trigger:** `GET /producer/orders` where the order's `producer_id` != authenticated producer's `person_id`
- **Rule:** Producers only see their own orders.
- **Expected behavior:** 403 Forbidden; filtered to own orders.
- **Traces to:** §6.10

### UC-SC-93 — Reject producer marking picked up on another producer's order
- **Actor:** System
- **Trigger:** `POST /orders/{ref}/mark-picked-up` when order's `producer_id` != authenticated producer's `person_id`
- **Rule:** Only the order's producer can mark picked up.
- **Expected behavior:** 403 Forbidden.
- **Traces to:** §6.5

### UC-SC-94 — Reject bidder accessing another bidder's bid detail
- **Actor:** System
- **Trigger:** `GET /me/bids/{ref}` where the bid's `member_id` != authenticated user's `person_id`
- **Rule:** Members see only their own bids.
- **Expected behavior:** 403 Forbidden (or 404).
- **Traces to:** §7.11

### UC-SC-95 — Reject admin viewing beyond configured permissions
- **Actor:** System
- **Trigger:** Admin attempting an action not permitted by their role (v1.15: single admin role, all actions permitted; this constraint is a placeholder for v1.16+ role separation).
- **Rule:** Role-based permissions apply.
- **Expected behavior:** 403 Forbidden.
- **Traces to:** §10

---

## Category 6: Concurrency Constraints

### UC-SC-96 — Reject concurrent order commits that would oversell batch
- **Actor:** System
- **Trigger:** Two simultaneous `POST /orders` for the same batch where total quantity > `available_quantity`
- **Rule:** Stock reservation must use row-locking; one order succeeds, the other fails.
- **Expected behavior:** One succeeds; one returns 409 Conflict with "This batch is sold out." No oversell possible.
- **Traces to:** §5.3, S7, T7

### UC-SC-97 — Reject concurrent queue promotions that would oversell batch
- **Actor:** System
- **Trigger:** Two simultaneous queue promotions from the batch open job competing for the same stock
- **Rule:** Row-locking on `available_quantity`; one promotion succeeds, the other skips.
- **Expected behavior:** One entry promotes; other entries stay `waiting`.
- **Traces to:** §5.5, T7, V7

### UC-SC-98 — Reject concurrent bid openings that would exceed available stock
- **Actor:** System
- **Trigger:** Two simultaneous `POST /auctions` for the same batch where combined quantity > `available_quantity`
- **Rule:** Row-locking; one succeeds, the other fails.
- **Expected behavior:** One succeeds; one returns 422 "Insufficient available stock."
- **Traces to:** §5.4, S7

### UC-SC-99 — Reject concurrent bid placements at the same amount
- **Actor:** System
- **Trigger:** Two simultaneous `POST /bids` at the same amount for the same auction
- **Rule:** Row-locking on the auction; one bid becomes `active`, the other is rejected or superseded.
- **Expected behavior:** One succeeds; one returns 409 "Someone placed a higher bid."
- **Traces to:** §5.4

### UC-SC-100 — Reject concurrent queue joins that would exceed queue ordering
- **Actor:** System
- **Trigger:** Two simultaneous `POST /queue` for the same product
- **Rule:** Row-locking on `QueueEntry` position; positions assigned atomically.
- **Expected behavior:** Both succeed with distinct positions (no duplicate positions).
- **Traces to:** §5.5

### UC-SC-101 — Reject concurrent bid confirmations
- **Actor:** System
- **Trigger:** Two simultaneous `POST /auctions/{id}/confirm` from the same provisional winner
- **Rule:** Idempotent confirmation; only one order created.
- **Expected behavior:** First succeeds; second returns 422 "Already confirmed." No duplicate order.
- **Traces to:** §5.4

---

## Category 7: Rate Limit / Abuse Constraints

### UC-SC-102 — Reject keyword alert SMS beyond 5/day sub-limit
- **Actor:** System
- **Trigger:** Keyword alert would fire when member already received 5 keyword alerts today
- **Rule:** 5/day sub-limit. Beyond → digest.
- **Expected behavior:** Alert queued for digest; no individual SMS sent.
- **Traces to:** §8.4, §5.6

### UC-SC-103 — Reject marketing SMS beyond 10/day total
- **Actor:** System
- **Trigger:** Marketing SMS (keyword, product subscription, batch opening) would fire when member already received 10 marketing SMS today
- **Rule:** 10/day marketing cap. Beyond → digest.
- **Expected behavior:** Digest queued; no individual SMS sent.
- **Traces to:** §8.4, §5.6

### UC-SC-104 — Reject QR uploads beyond max_qrs_per_person
- **Actor:** System
- **Trigger:** `POST /settings/qr` when active QRs = 10
- **Rule:** Max 10 QRs per person.
- **Expected behavior:** 422; no QR created.
- **Traces to:** §5.9, §17

### UC-SC-105 — Reject media upload beyond tier caps
- **Actor:** System
- **Trigger:** `POST /media/images` or `POST /media/videos` when product already at cap
- **Rule:** Per-product caps (6/1/60s free; 12/3/180s paid).
- **Expected behavior:** 422; no upload.
- **Traces to:** §5.8

### UC-SC-106 — Reject OTP sends beyond 5/hour/phone
- **Actor:** System
- **Trigger:** `POST /auth/otp/send` when 5 OTPs already sent to this phone in the last hour
- **Rule:** 5 sends/hour/phone.
- **Expected behavior:** 429 Too Many Requests; message "Too many verification requests. Try again in an hour."
- **Traces to:** §5.16

### UC-SC-107 — Reject OTP verification beyond 10 attempts/code
- **Actor:** System
- **Trigger:** `POST /auth/otp/verify` when 10 verification attempts already made for this code
- **Rule:** 10 attempts/code; lockout on excess.
- **Expected behavior:** 429; message "Too many attempts. Request a new code."
- **Traces to:** §5.16

### UC-SC-108 — Reject feedback votes beyond 20/day
- **Actor:** System
- **Trigger:** `POST /feedback/{id}/vote` when 20 votes cast today
- **Rule:** 20 votes/day.
- **Expected behavior:** 429; no vote.
- **Traces to:** §5.14, §5.16

---

## Category 8: Time-Based Constraints

### UC-SC-109 — Reject bid after ends_ts (clock authority, not job)
- **Actor:** System
- **Trigger:** `POST /bids` when `now > auction.ends_ts` even if the close job hasn't run yet
- **Rule:** `ends_ts` is the authority. Jobs reconcile; they don't gate.
- **Expected behavior:** 409 Conflict; message "This bid has ended."
- **Traces to:** §5.4, R14

### UC-SC-110 — Reject order cancellation after ready
- **Actor:** System
- **Trigger:** `POST /orders/{ref}/cancel` when `order.status != ordered` OR batch has closed
- **Rule:** Cancellation only while `ordered` and batch still open.
- **Expected behavior:** 422; message "This order can no longer be cancelled."
- **Traces to:** §7.12

### UC-SC-111 — Reject queue entry edit after promotion
- **Actor:** System
- **Trigger:** `PATCH /queue/{ref}` when status != waiting
- **Rule:** Only waiting entries can be edited.
- **Expected behavior:** 422.
- **Traces to:** §5.5

### UC-SC-112 — Reject marking batch picked up before pickup window
- **Actor:** System
- **Trigger:** `POST /batches/{id}/mark-picked-up` when `now < pickup_window_start`
- **Rule:** Batch can only be marked picked up during or after the pickup window.
- **Expected behavior:** 422; message "The pickup window hasn't started yet."
- **Traces to:** §5.3, T19

### UC-SC-113 — Reject feedback edit after 24h (clock)
- **Actor:** System
- **Trigger:** `PATCH /feedback/{id}` when `now - created_ts > 24h`
- **Rule:** 24h edit window.
- **Expected behavior:** 422; no change.
- **Traces to:** §5.14

### UC-SC-114 — Reject specific-date queue entry after 30 days expiry
- **Actor:** System
- **Trigger:** Queue promotion would fire for an entry where `now - joined_ts > 30 days` and no matching batch was created
- **Rule:** Specific-date entries expire after 30 days.
- **Expected behavior:** Entry `expired`; member notified.
- **Traces to:** §5.5, T10

### UC-SC-115 — Reject marking ready on a cancelled batch
- **Actor:** System
- **Trigger:** `POST /batches/{id}/mark-ready` when `batch.status = cancelled`
- **Rule:** Cancelled batches cannot be marked ready.
- **Expected behavior:** 422.
- **Traces to:** §5.3

### UC-SC-116 — Reject placing order on a closed batch (regardless of job state)
- **Actor:** System
- **Trigger:** `POST /orders` when `now > batch.close_ts` even if the close job hasn't run yet
- **Rule:** `close_ts` is the authority.
- **Expected behavior:** 409 Conflict; message "This batch has closed."
- **Traces to:** §5.3

### UC-SC-117 — Reject producer creating batch with past pickup date
- **Actor:** System
- **Trigger:** `POST /batches` with `pickup_window_start < now` or `pickup_window_override.start < now`
- **Rule:** Pickup must be in the future.
- **Expected behavior:** 422; field error.
- **Traces to:** §5.3, R28

### UC-SC-118 — Reject stale hold release on already-released holds
- **Actor:** System
- **Trigger:** Background job tries to release a hold that was already released (race between order cancel and hold expiry)
- **Rule:** Idempotent hold release; no-op if already released.
- **Expected behavior:** No-op; no error.
- **Traces to:** §14, §5.3

### UC-SC-119 — Reject auto-confirm on already-confirmed orders
- **Actor:** System
- **Trigger:** Auto-confirm job fires for an order that was already marked picked up by producer or buyer
- **Rule:** Idempotent; no-op if already picked up.
- **Expected behavior:** No-op.
- **Traces to:** §14, §5.16

### UC-SC-120 — Reject batch open job transition on manually-opened batches
- **Actor:** System
- **Trigger:** Batch open job fires for a batch that was already opened (or manually set to open by the producer)
- **Rule:** Idempotent; no-op if already open.
- **Expected behavior:** No-op.
- **Traces to:** §14, §5.3

---

## Category 9: Transaction trust constraints

### UC-SC-121 — Reject trust rating before order picked_up
- **Actor:** System
- **Trigger:** `POST /orders/{id}/trust-rating` when `Order.status != picked_up`
- **Rule:** Ratings only after handoff complete (§5.7, §5.19).
- **Expected behavior:** 422; no row created.
- **Traces to:** §5.19

### UC-SC-122 — Reject duplicate trust rating per order per rater
- **Actor:** System
- **Trigger:** Second `POST` for same `(order_id, rater_id)`
- **Rule:** Unique `(order_id, rater_id)` on `OrderTrustRating`.
- **Expected behavior:** 409 or 422; no duplicate.
- **Traces to:** §5.19

### UC-SC-123 — Reject trust score outside 1–5
- **Actor:** System
- **Trigger:** Submit with `score` ∉ {1,2,3,4,5}
- **Rule:** Integer score required.
- **Expected behavior:** 422; field error.
- **Traces to:** §5.19

### UC-SC-124 — Reject counterparty rating reveal before double-blind conditions met
- **Actor:** System
- **Trigger:** `GET` order trust ratings for party A before both submitted and before window close
- **Rule:** Neither party sees the other's score/feedback until both submit or window closes (§5.19).
- **Expected behavior:** 200 with blind state only (no counterparty fields); no leak via API.
- **Traces to:** §5.19

### UC-SC-125 — Reject trust rating submission after window close
- **Actor:** System
- **Trigger:** `POST` after `picked_up_ts + trust_rating_window_days`
- **Rule:** Window closed; no new submissions.
- **Expected behavior:** 422; message that window closed.
- **Traces to:** §5.19, §17

### UC-SC-126 — Reject trust rating by non-counterparty
- **Actor:** System
- **Trigger:** `POST` when authenticated person is neither buyer nor producer on the order
- **Rule:** Rater must be order member or producer.
- **Expected behavior:** 403.
- **Traces to:** §5.19

### UC-SC-127 — Reject public exposure of private trust feedback text
- **Actor:** System
- **Trigger:** Browse, profile, or search APIs aggregating `feedback_text`
- **Rule:** Feedback text is private; only `trust_badge_tier` is public.
- **Expected behavior:** Fields omitted from public responses; admin default UI does not list feedback text at launch.
- **Traces to:** §5.19

### UC-SC-128 — Exclude voided trust ratings from badge recompute
- **Actor:** System
- **Trigger:** UC-S-18 job aggregates ratings
- **Rule:** Rows with `voided_ts` set do not contribute to weighted_count or weighted_average.
- **Expected behavior:** Voided rows ignored; tiers reflect remaining eligible ratings.
- **Traces to:** §5.19, §9.14

### UC-SC-129 — Reject batch delete when ineligible
- **Actor:** System
- **Trigger:** `DELETE /api/batches/{id}` when batch has orders, status is not `scheduled`/`open`/`cancelled`, or batch is archived
- **Rule:** Delete only when `order count = 0` and status ∈ {`scheduled`, `open`, `cancelled`} and `archived_at` null.
- **Expected behavior:** 422 with message; when orders exist, copy suggests archive.
- **Traces to:** §5.3

### UC-SC-130 — Reject batch archive when ineligible
- **Actor:** System
- **Trigger:** `POST /api/batches/{id}/archive` when batch is delete-eligible, already archived, or does not meet archive rules
- **Rule:** Archive only when not delete-eligible and (`order count > 0` or status ∈ {`closed`, `ready`, `picked_up`}).
- **Expected behavior:** 422; no update to `archived_at`.
- **Traces to:** §5.3

### UC-SC-132 — Reject active product cap violation
- **Actor:** System
- **Trigger:** Publish, create-with-publish, or `paused` → `active` when `active_count >= resolveProducerActiveProductLimit(producerId)`
- **Rule:** Only `draft` create, explicit `paused` create, and `active` → `paused` allowed at cap (§5.12.1); admin override exempt.
- **Expected behavior:** 422 with `code = producer_active_product_cap`, `limit`, `count`, `elevated`; UI toast uses `error` string.
- **Traces to:** §5.12.1

### UC-SC-133 — Reject per-product batch cap violation
- **Actor:** System
- **Trigger:** `POST /api/batches` or `POST /api/batches/multi` when non-terminal batch count for the product is already at limit
- **Rule:** Count `scheduled`, `open`, `closed`, `ready` toward cap; `picked_up` and `cancelled` do not count (§5.12.1). MTO **materialized slices** do not count; only **offering** rows count (§5.3).
- **Expected behavior:** 422 with `code = producer_batch_cap`, `limit`, `count`, `elevated`; multi-create skips capped rows or 422 when no valid rows remain.
- **Traces to:** §5.12.1

### UC-SC-134 — Reject order when MTO pickup day cap exceeded
- **Actor:** System
- **Trigger:** `POST /orders` (or checkout commit) with pickup local date where `requested_qty > dayCapRemaining(offering, d)`
- **Rule:** Specific error (e.g. `mto_pickup_day_capacity_exceeded`); no partial reservation.
- **Expected behavior:** 422; stock and day cap unchanged.
- **Traces to:** §5.3

### UC-SC-135 — Reject order when MTO pickup date ineligible
- **Actor:** System
- **Trigger:** Order for offering with pickup date before earliest eligible, non-pickup day, or offering paused/closed
- **Rule:** Distinct error from day-cap and horizon cases.
- **Expected behavior:** 422 with field-level guidance.
- **Traces to:** §5.3, UC-B-41

### UC-SC-136 — Reject order when MTO pickup date beyond horizon
- **Actor:** System
- **Trigger:** `POST /orders` with `pickupLocalDate` where `d > earliest + resolveMaxPickupDaysAhead(offering)` calendar days
- **Rule:** Horizon = offering `max_pickup_days_ahead` when set, else `SystemConfig.mto_max_pickup_days_ahead` (default 60).
- **Expected behavior:** 422 (e.g. `mto_pickup_date_beyond_horizon`); distinct from UC-SC-135.
- **Traces to:** §5.3, §17

### UC-SC-137 — Concurrent last unit on MTO pickup day
- **Actor:** System
- **Trigger:** Two simultaneous order commits for last `dayCapRemaining` on date `d` (or last offering stock)
- **Rule:** Exactly one succeeds; other fails with day-cap or sold-out error; no oversell (row lock in one transaction).
- **Expected behavior:** Integration test per AGENTS.md concurrency gate.
- **Traces to:** §5.3, UC-SC-134

### UC-SC-138 — Concurrent last unit on shared batch pool
- **Actor:** System
- **Trigger:** Two simultaneous order commits against **different** batch rows in the same **capacity group**, depleting the last pool unit
- **Rule:** Exactly one succeeds; other fails with sold-out error; pool `FOR UPDATE` in one transaction.
- **Expected behavior:** Integration test per AGENTS.md concurrency gate.
- **Traces to:** §5.3 (capacity groups), UC-P-06b

### UC-SC-139 — Auction reserves from shared batch pool
- **Actor:** Producer / System
- **Trigger:** Auction opened on one row in a capacity group
- **Rule:** `quantity` reserved from **`BatchCapacityPool.available_quantity`**; sibling rows show reduced group availability.
- **Expected behavior:** Other rows not buyable beyond pool; cancel auction restores pool.
- **Traces to:** §5.3, §5.4

### UC-SC-140 — Concurrent last slot on MTO group day cap (two locations)
- **Actor:** System
- **Trigger:** Two simultaneous MTO orders same **local pickup date** at **different** offering locations in one capacity group, one slot remaining on group day cap
- **Rule:** Group **`MtoCapacityGroupDayCap`** lock; one succeeds; other `mto_pickup_day_capacity_exceeded`.
- **Expected behavior:** Integration test.
- **Traces to:** §5.3, UC-SC-134

### UC-SC-141 — Reject roving group create with mixed modes or mismatched MTO settings
- **Actor:** System
- **Trigger:** Producer submits one `creation_event_id` group with both `batch` and `made_to_order` rows, or MTO offerings with different `max_units_per_pickup_day` / listing windows when pool-backed
- **Rule:** Forbidden at API validation (§5.2).
- **Expected behavior:** 422 with specific error; no partial pool.
- **Traces to:** §5.2, §6.5, UC-P-06b

### UC-SC-142 — Reject mixed food and livestock in vendor cart
- **Actor:** System
- **Trigger:** `POST` cart line or checkout with `Product.grouping` differing from cart's `grouping`
- **Rule:** Vendor cart homogeneous by grouping (§5.23).
- **Expected behavior:** 422; no line added / checkout blocked.
- **Traces to:** §5.23

### UC-SC-143 — Reject duplicate batch line in vendor cart
- **Actor:** System
- **Trigger:** Second cart line for same `batch_id` (or same MTO materialization key)
- **Rule:** At most one line per batch per cart (extends UC-SC-13 spirit for pre-commit cart).
- **Expected behavior:** 422 or merge quantity per API design.
- **Traces to:** §5.23

### UC-SC-144 — Vendor checkout all-or-nothing on failure
- **Actor:** System
- **Trigger:** Any order create fails during vendor checkout orchestrator
- **Rule:** Single transaction; no partial group.
- **Expected behavior:** Rollback; no `VendorCheckoutGroup`; member sees error.
- **Traces to:** §5.23

### UC-SC-145 — Reject mixed buy-now and trade in one vendor checkout
- **Actor:** System
- **Trigger:** Checkout payload with mixed `sale_channel` lines
- **Rule:** Trade-only cart separate from buy-now v1.
- **Expected behavior:** 422.
- **Traces to:** §5.23

### UC-SC-146 — Reject second food fulfillment style on product
- **Actor:** System
- **Trigger:** Batch/offering create would introduce opposing style while other has non-terminal batches on same food product
- **Rule:** Strict one style per food SKU (§5.22).
- **Expected behavior:** 422 with guidance.
- **Traces to:** §5.22

### UC-SC-147 — Materialize ready-now handoff batch row at commit
- **Actor:** System
- **Trigger:** Order create for pool `member_picks_handoff_date = true`
- **Rule:** Idempotent find-or-create `batch` row per `(creation_event_id, location, pickup_local_date)`; `mode = batch`, `source_offering_batch_id` null.
- **Expected behavior:** Stable `batch_id` on order; row schedule from location hours on `d`.
- **Traces to:** §5.3

### UC-SC-148 — Pool exhaustion blocks Case 3 orders
- **Actor:** System
- **Trigger:** `pool.available_quantity = 0`
- **Expected behavior:** New orders rejected; eligible-dates empty (`pool_sold_out`).
- **Traces to:** §5.3

### UC-SC-149 — Concurrent last-unit Case 3 pool reservation
- **Actor:** System
- **Trigger:** Two commits for last unit, different pickup dates
- **Expected behavior:** One success, one failure; pool never negative.
- **Traces to:** §5.3, AGENTS.md concurrency

### UC-SC-150 — Optional per-day cap on Case 3 pool (throttle only)
- **Actor:** System
- **Trigger:** Order exceeds `max_units_per_pickup_day` for date d but pool > 0
- **Expected behavior:** `mto_pickup_day_capacity_exceeded` (or dedicated code); other dates still eligible.
- **Traces to:** §5.3

---

## Summary

| Category | Use case range | Count |
|---|---|---|
| Data integrity | UC-SC-01 to UC-SC-14 | 14 |
| State transitions | UC-SC-15 to UC-SC-22 | 8 |
| Business logic | UC-SC-23 to UC-SC-49 | 27 |
| Validation | UC-SC-50 to UC-SC-78 | 29 |
| Authorization | UC-SC-79 to UC-SC-95 | 17 |
| Concurrency | UC-SC-96 to UC-SC-101 | 6 |
| Rate limit / abuse | UC-SC-102 to UC-SC-108 | 7 |
| Time-based | UC-SC-109 to UC-SC-120 | 12 |
| Transaction trust | UC-SC-121 to UC-SC-128 | 8 |
| Batch retention | UC-SC-129 to UC-SC-130 | 2 |
| Producer capacity | UC-SC-132 to UC-SC-133 | 2 |
| MTO pickup scheduling | UC-SC-134 to UC-SC-137 | 4 |
| Shared capacity groups | UC-SC-138 to UC-SC-141 | 4 |
| Vendor cart / food fulfillment guards | UC-SC-142 to UC-SC-146 | 5 |
| Ready now Case 3 (pool + checkout handoff date) | UC-SC-147 to UC-SC-150 | 4 |
| **Total** | | **149** |

---

## Notes

- Every constraint use case traces to a specific design section and (where applicable) a specific design decision item from the inconsistency sweeps (S/M/N/B/O/F/A/P/T/X/R/T/V).
- Concurrency constraints (Category 6) require integration tests that simulate parallel requests; unit tests alone cannot verify row-locking behavior.
- Rate limit constraints (Category 7) require time-mocked tests to verify daily/hourly resets.
- Time-based constraints (Category 8) require clock-mocking to verify that `ends_ts`, `close_ts`, and expiry windows are enforced independently of background jobs.
- Idempotency constraints (UC-SC-118 through UC-SC-120) verify that background jobs are re-runnable without side effects.

---

**End of Part 2b: System Constraint Use Cases.**

`docs/use-cases.md` v1.17: Part 1 (**116** actor use cases, incl. UC-P-30/31 food fulfillment + vendor cart + Case 3 UC-P-05c, UC-B-04c, UC-B-05c) + Part 2 (**149** constraint use cases, incl. UC-SC-142–150 vendor cart / food / Case 3 guards) = **265 total use cases**.

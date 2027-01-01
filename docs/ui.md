# UI Specification — Community Food Cooperative v1.17

**Version:** 1.2
**Source spec:** Design Brief v1.17
**Status:** Approved for build (v1.17; amended 2026-12-29 — food fulfillment Ready now / Made for pickup; vendor cart M-cart / M-checkout / M-group; prior v1.16 amendments retained)

**Document structure:**
- **Part 1 (this document):** Design tokens, layout and navigation, component library.
- **Part 2:** Member screens (Home/Browse, Product detail, Checkout, My activity, Skills wanted, Feedback, Settings, Support modal).
- **Part 3:** Producer and admin screens (Dashboard, Getting started, Product creation, Batch creation single and multi, Batch management, Producer orders, Producer settings, all admin screens).

This document defines **how things look and behave**. Behavior is defined in `docs/design.md`. Use cases are in `docs/use-cases.md`.

---

## §1 Design tokens

### 1.1 Colors

**Brand**
- Primary: `#1F5C3A` (deep green — community, food, trust)
- Primary hover/pressed: `#16452B`
- Primary tint (backgrounds): `#E8F0EA`
- Secondary: `#C9772B` (warm amber — non-primary CTAs, accents)
- Secondary hover/pressed: `#A45F1F`

**Semantic**
- Success: `#2E7D32` (badges, success toasts, checkmarks)
- Success tint: `#E8F5E9`
- Warning: `#B26A00` (warnings, pending states)
- Warning tint: `#FFF4E0`
- Danger: `#C62828` (destructive actions, errors)
- Danger tint: `#FDECEC`
- Info: `#1565C0` (informational toasts, hints)
- Info tint: `#E3F0FC`

**Neutrals**
- Neutral 900 (primary text): `#1A1A1A`
- Neutral 700 (secondary text): `#4A4A4A`
- Neutral 500 (muted text, placeholders): `#7A7A7A`
- Neutral 300 (disabled): `#C4C4C4`
- Neutral 200 (borders, dividers): `#E0E0E0`
- Neutral 100 (backgrounds, cards on white): `#F7F7F5`
- Neutral 50 (page background): `#FAFAF8`
- White: `#FFFFFF`

**Using colors**
- Primary is used for primary CTAs, active nav, focus rings, links.
- Secondary is used for secondary CTAs and non-destructive emphasis.
- Semantic colors are used only for their semantic purpose (never decorative).
- Never use raw hex values in components — always reference tokens via Tailwind config or CSS variables.

### 1.2 Typography

**Font stack (system — no custom fonts in v1)**
```
font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif;
```

**Scale**

| Token | Size | Weight | Line height | Letter spacing | Usage |
|---|---|---|---|---|---|
| H1 | 24px | 700 | 1.25 | normal | Screen title on detail screens |
| H2 | 20px | 600 | 1.3 | normal | Section titles, card headings |
| H3 | 18px | 600 | 1.35 | normal | Sub-section headers, modal titles |
| Body | 16px | 400 | 1.5 | normal | Default text |
| Body strong | 16px | 600 | 1.5 | normal | Emphasis within body |
| Body small | 14px | 400 | 1.5 | normal | Secondary text, helper, metadata |
| Body small strong | 14px | 600 | 1.5 | normal | Labels for form fields |
| Caption | 12px | 500 | 1.4 | 0.02em | Section headers (uppercase), timestamps |
| Micro | 11px | 500 | 1.3 | normal | Badge text, tags |

**Number formatting**
- Prices: `$8.00` (dollar sign, two decimals, no space).
- Quantities with units: `3 gallons`, `1 lb`, `12 eggs` (space between number and unit).
- Dates: `Sat, Nov 14` (weekday, month, day — no year in screen copy unless context requires).
- Dates with year (when needed): `Sat, Nov 14, 2026`.
- Times: `8:00am`, `8:00–11:00am` (am/pm lowercase, no space, en-dash for ranges).

### 1.3 Spacing scale

All spacing uses multiples of 4px from this scale. No arbitrary values.

| Token | Value |
|---|---|
| space-1 | 4px |
| space-2 | 8px |
| space-3 | 12px |
| space-4 | 16px |
| space-6 | 24px |
| space-8 | 32px |
| space-12 | 48px |

**Default usage:**
- Within a component (icon + text): `space-2`.
- Between related items (label + field): `space-2`.
- Between form fields: `space-4`.
- Between sections: `space-6`.
- Between major page blocks: `space-8`.
- Page horizontal padding (mobile): `space-4` (16px).

### 1.4 Border radius

| Token | Value | Usage |
|---|---|---|
| radius-sm | 6px | Inputs, badges, small buttons |
| radius-md | 12px | Cards, modals, larger buttons |
| radius-lg | 16px | Image containers, large feature cards |
| radius-full | 9999px | Pills, circular icons, avatars |

### 1.5 Shadows

| Token | Value | Usage |
|---|---|---|
| shadow-card | `0 1px 2px rgba(0,0,0,0.06)` | Cards on page background |
| shadow-elevated | `0 4px 12px rgba(0,0,0,0.10)` | Dropdowns, popovers |
| shadow-modal | `0 8px 24px rgba(0,0,0,0.12)` | Modals |
| shadow-sticky | `0 -2px 8px rgba(0,0,0,0.08)` | Sticky CTAs, bottom bars |

### 1.6 Motion

- Standard transition: `150ms ease-out` (all color, transform, opacity changes).
- Modal enter/exit: `200ms ease-out`.
- No decorative animation.
- All motion respects `prefers-reduced-motion: reduce` (transitions collapse to instant).

### 1.7 Icons

- Set: **Lucide** (`lucide-react`).
- Sizes: 16px (inline with text), 20px (buttons, list trailing), 24px (navigation, larger actions).
- Stroke: 2px (Lucide default).
- Color: inherits `currentColor`.

### 1.8 Focus rings

- 2px solid `#1F5C3A`, offset 2px.
- Applied to all focusable elements on `:focus-visible`.
- Never removed — only restyled for contrast.

---

## §2 Layout and navigation

### 2.1 Breakpoints

| Name | Width | Notes |
|---|---|---|
| Mobile | 360–767px | **Primary design target** |
| Tablet | 768–1023px | Responsive adaptations |
| Desktop | 1024px+ | Admin is desktop-first; member/producer are centered |

All member and producer screens are designed mobile-first and must work cleanly at 360px width. Tablet and desktop are enhancements.

### 2.2 Mobile layout (member and producer)

```
┌─────────────────────────────────┐
│ Header (sticky, 56px)           │
│ ← Title              [action]   │
├─────────────────────────────────┤
│                                 │
│ Content area                    │
│ (scrollable, 16px horiz pad)    │
│                                 │
│                                 │
├─────────────────────────────────┤
│ Sticky CTA (optional, 72px)     │
│ [Primary action]                │
├─────────────────────────────────┤
│ Bottom nav (sticky, 64px)       │
│ Home Browse Skills Activity Feedback Settings │
└─────────────────────────────────┘
```

**Header (sticky, 56px)**
- Left: back button (icon-only, 44×44px tap target) or nothing on root screens.
- Center: title (Body strong, truncated with ellipsis if long).
- Right: optional action (icon-only, 44×44px tap target).

**Content area**
- Scrollable vertically.
- 16px horizontal padding.
- Safe-area bottom padding when sticky CTA or nav is present.

**Sticky CTA (optional, 72px)**
- Only present on screens with a primary action (product detail, checkout, batch creation).
- Full-width button within 16px horizontal padding.
- Shadow `shadow-sticky` above it to separate from content.

**Bottom nav (sticky, 64px + safe-area)**
- 6 tabs (member), 5 tabs (producer), equal width, icon (24px) + label (12px) stacked vertically.
- Active tab: primary color icon and label.
- Inactive tab: neutral-700 icon and label.
- Tap target: full 64px height, min 44px width per tab.

### 2.3 Navigation models

**Member bottom nav (6 tabs)**

| Tab | Icon | Destination |
|---|---|---|
| Home | `home` | Home / browse feed |
| Browse | `search` | Product browse |
| Skills | `briefcase` | Skills wanted board |
| Activity | `list` | Orders, bids, queue |
| Feedback | `message-circle` | Feedback board |
| Settings | `settings` | Settings hub (`/settings`) |

**Producer bottom nav (5 tabs)**

| Tab | Icon | Destination |
|---|---|---|
| Dashboard | `layout-dashboard` | Producer overview |
| Products | `package` | Product management |
| Batches | `calendar` | Batch management |
| Orders | `clipboard-list` | Orders list |
| Settings | `settings` | Producer settings |

**Admin layout (desktop-first)**
```
┌──────────┬──────────────────────────┐
│ Sidebar  │ Header                   │
│ (240px)  ├──────────────────────────┤
│          │                          │
│ Triage   │ Content area             │
│ Users    │ (max-width 1200px)       │
│ Stores   │                          │
│ Batches  │                          │
│ Orders   │                          │
│ ...      │                          │
└──────────┴──────────────────────────┘
```

- Sidebar: fixed left, 240px, scrollable if content overflows.
- Sidebar items: icon (20px) + label (Body small), 44px row height, active item has primary tint background and left border.
- On tablet/mobile: sidebar collapses to hamburger drawer.
- Header (desktop): search, admin name, sign out.

**Admin sidebar items (in order)**

Triage · Users · Stores · Batches · Orders · Auctions · Moderation · Disputes · Feedback · Problem reports · Subscriptions · Featured Placement · Media · Keyword Alerts · Skills Wanted · Audit Log · Settings (founder only)

### 2.4 Modal patterns

**Confirmation modal**
- Centered, max-width 480px, padding 24px.
- Title (H3), body (Body), two buttons at bottom right (Cancel, Confirm).
- Destructive: confirm button is red danger; body explicitly states the consequence.
- Escape key closes (except for destructive actions during submission).
- Tap outside: closes for non-destructive; does nothing for destructive.

**Form modal (drawer on mobile)**
- On mobile: slides up from bottom, 90vh max height, safe-area bottom, drag handle at top.
- On desktop: centered modal, max-width 640px.
- Header: title + close button.
- Content: scrollable.
- Footer: Cancel + primary action.

**Full-screen modal (rare)**
- For image lightbox and critical confirmations only.
- Full viewport, close button top-right.

### 2.5 Toast patterns

- Position: bottom center, above bottom nav (mobile) or bottom-right (desktop).
- Width: max 400px, full-width minus 32px on mobile.
- Padding: 12px 16px.
- Border-left: 4px solid semantic color.
- Auto-dismiss: 3 seconds (5 seconds for errors).
- Max one visible at a time; queue additional.
- Dismissible by swipe (mobile) or close button.
- No action buttons inside toasts (use modals for confirmations).

### 2.6 Empty states

Every list, feed, or collection must have an empty state:
- Icon (Lucide, 48px, `neutral-300`).
- Title (H3, "No [items] yet").
- Optional body (Body small, contextual explanation).
- Optional primary action (Secondary button, "Take action").

Examples:
- Browse empty: "No products available yet." / "Check back soon, or sign up for keyword alerts." / [Set up alerts]
- Feedback empty: "No suggestions yet." / "Be the first to suggest an improvement." / [Suggest an improvement]
- Orders empty: "No orders yet." / "When you order, your orders will appear here."

### 2.7 Loading states

**Skeleton**
- Grey blocks (neutral-200) with rounded corners matching final content shape.
- No shimmer animation (respects `prefers-reduced-motion`; simple pulse at 1.5s).
- Use for: list items, product cards, batch rows, order rows.

**Spinner**
- Circular, 24px, primary color, 1s rotation.
- Use for: button loading, form submission, single-item loads.

**Full-screen loading**
- Rare. Spinner centered with "Loading..." caption.
- Only for initial app load and admin login.

### 2.8 Error states

**Inline error (form fields)**
- Red text below the field (12px).
- Red border on the input.
- Field marked `aria-invalid="true"` and `aria-describedby` pointing to error.

**Toast error (action failure)**
- Red toast with short message and optional "Retry" text button.

**Full-screen error**
- Icon (Lucide `alert-circle`, 48px, danger).
- Title (H3, "Something went wrong").
- Body (Body small, explains what happened).
- Primary button "Try again".
- Used for: page-level load failures, offline state.

---

## §3 Component library

### 3.1 Button

**Variants**

| Variant | Background | Text | Border | Usage |
|---|---|---|---|---|
| Primary | `#1F5C3A` | White | None | Main action on a screen |
| Secondary | Transparent | `#1F5C3A` | 1px `#1F5C3A` | Secondary action |
| Tertiary | Transparent | `#1F5C3A` | None | Inline/text action |
| Danger | `#C62828` | White | None | Destructive action |
| Danger secondary | Transparent | `#C62828` | 1px `#C62828` | Destructive secondary |

**Sizes**

| Size | Height | Padding | Font | Usage |
|---|---|---|---|---|
| Large | 48px | 16px | Body strong | Primary CTAs, sticky CTAs |
| Medium | 40px | 12px | Body small strong | Secondary actions, modal buttons |
| Small | 32px | 8px | Body small strong | Inline actions, list row actions |

**Rules**
- Full-width on mobile forms and sticky CTAs.
- Loading state replaces label with a centered spinner; disables pointer events.
- Disabled: 50% opacity, no pointer events, `aria-disabled="true"`.
- Focus: 2px primary ring, offset 2px.
- Minimum tap target: 44×44px (visual size can be smaller — pad the tap area).

### 3.2 Card

- Background: white.
- Border radius: `radius-md` (12px).
- Shadow: `shadow-card`.
- Padding: 16px.
- Optional image: full-bleed at top, aspect ratio 1:1 or 16:9.
- Optional border: 1px `neutral-200` (for cards on tinted backgrounds).
- Interactive cards: subtle press state (scale 0.99, 100ms) and `role="button"`.

### 3.3 Form fields

**Text input**
- Height: 48px (mobile), 40px (desktop).
- Padding: 12px horizontal.
- Border: 1px `neutral-200`.
- Border radius: `radius-sm` (6px).
- Font: Body (16px) — critical on mobile to prevent iOS zoom on focus.
- Placeholder: `neutral-500`.
- Focus: 2px primary ring.
- Error: red border, red error text below.

**Textarea**
- Same styling as text input.
- Min height: 96px.
- Auto-grow up to 200px.

**Select**
- Mobile: native `<select>` (uses OS picker).
- Desktop: custom dropdown with Lucide `chevron-down` icon.
- Same sizing as text input.

**Radio group**
- Row height: 44px.
- Circle indicator: 20px, 2px border.
- Selected: primary fill with white check dot.
- Label: Body (16px).
- Helper text below group: Body small, muted.

**Checkbox**
- Size: 24×24px.
- Border: 2px `neutral-200`, radius 4px.
- Selected: primary fill with white check icon.
- Label: Body (16px), tap target 44×44px wrapping the row.

**Toggle**
- Size: 44×24px.
- Off: `neutral-200` track, white thumb.
- On: primary track, white thumb.
- Label: Body (16px) to the left.
- Tap target: 44px height.

**Field label**
- Body small strong (14px, 600), `neutral-900`.
- 8px below: input.
- Required fields: red asterisk after label.
- Optional fields: "(optional)" in `neutral-500` after label.

**Helper text**
- Body small (14px), `neutral-700`.
- 4px below input.

**Error text**
- Body small (14px), `danger`.
- 4px below input.
- Icon: Lucide `alert-circle` 14px, inline.

### 3.4 List row

- Height: 56px minimum (64px if two-line).
- Padding: 16px horizontal.
- Border-bottom: 1px `neutral-200` (except last item).
- Layout: [leading icon/avatar] + [content] + [trailing].
- Content: title (Body strong) + optional subtitle (Body small, muted).
- Trailing: chevron, value, toggle, or action.
- Interactive rows: `role="button"`, press state (background `neutral-100`).

### 3.5 Section header

- Uppercase.
- Caption size (12px, 500).
- Letter spacing 0.02em.
- Color `neutral-700`.
- Margin bottom: 8px.
- Optional right-aligned action ("See all" link, Body small primary).

### 3.6 Badge / pill

**Sizes**
- Small: 20px height, 8px horizontal padding, 11px text.
- Medium: 24px height, 12px padding, 12px text.

**Variants**
- Neutral: `neutral-100` bg, `neutral-700` text.
- Success: `#E8F5E9` bg, `#2E7D32` text.
- Warning: `#FFF4E0` bg, `#B26A00` text.
- Danger: `#FDECEC` bg, `#C62828` text.
- Info: `#E3F0FC` bg, `#1565C0` text.

**Status labels used**
- Order: `Ordered` (neutral), `Ready` (success), `Picked up` (neutral), `Cancelled` (danger). Backend status is always `picked_up` at handoff; member UI may show **Received** on delivery orders while keeping the same enum (`docs/design.md` §5.7).
- Batch: `Scheduled` (info), `Open` (success), `Closed` (neutral), `Ready` (success), `Picked up` (neutral), `Cancelled` (danger).
- Auction: `Open` (success), `Closed` (neutral), `Cancelled` (danger).
- Feedback: `Open` (neutral), `Planned` (info), `In progress` (info), `Done` (success), `Declined` (danger).
- Plan tier: `Free` (neutral), `Paid` (success).
- Producer application: `Pending` (warning), `Approved` (success), `Denied` (danger).

### 3.7 Divider

- 1px horizontal line, `neutral-200`.
- Margin: 16px vertical (space-4).

### 3.8 Product card

Used on Browse and producer product lists.

```
┌─────────────────────────────────┐
│ ┌──────┐  Product name          │
│ │ img  │  1 gallon · $8.00      │
│ │ 80px │  Available Sat, Nov 14 │
│ └──────┘  Pickup only           │
└─────────────────────────────────┘
```

- Image: 80×80px, square, rounded `radius-sm`, left-aligned.
- Content: title (Body strong), size + price (Body small), status line (Body small), delivery line (Caption).
- Padding: 12px.
- Entire card tappable.
- Card border-radius: `radius-md`.
- No shadow (relies on card border on tinted backgrounds).

### 3.9 Batch row (selectable)

Used on Product detail.

**Available state**
```
┌─────────────────────────────────────┐
│ Sat, Nov 14          3 available    │
│ 8:00–11:00am · The farm stand       │
└─────────────────────────────────────┘
```

- Border: 1px `neutral-200`, radius `radius-sm`.
- Padding: 12px.
- Selected: 2px primary border + primary tint background.
- Left: date (Body strong) + time/location (Body small, muted).
- Right: availability (Body small).

**Sold out state**
```
┌─────────────────────────────────────┐
│ Sat, Nov 14          Sold out       │
│ 8:00–11:00am · The farm stand       │
│ [Queue for next batch]              │
└─────────────────────────────────────┘
```

- Greyed (neutral-500 text, neutral-100 bg).
- "Queue for next batch" is a small tertiary button (not the full row tap).

### 3.10 Sticky CTA bar

- Position: `fixed` bottom, above bottom nav.
- Height: 72px + safe-area inset.
- Background: white.
- Shadow: `shadow-sticky`.
- Padding: 12px 16px.
- Content: single primary button, full-width.
- Optional secondary line above button (Body small, muted).

### 3.11 Confirmation dialog

- Centered modal, max-width 400px.
- Padding: 24px.
- Title (H3): e.g., "Cancel this batch?"
- Body (Body): consequence summary, e.g., "This will cancel 3 orders and notify 3 members. This can't be undone."
- Buttons: Cancel (Secondary) + Confirm (Danger for destructive, Primary otherwise).
- Confirm button loading state during submission.
- Escape and tap-outside disabled during submission.

### 3.12 Avatar / producer badge

- Circular, 32px or 40px.
- Initials in circle with primary tint background if no photo.
- Used in producer cards, order details, admin lists.

### 3.13 Trust badge (public)

- Pill or compact chip; **no numeric score**.
- Tiers: **New**, **Established**, **Trusted** (labels from `Person.trust_badge_tier`).
- Colors: New = neutral-500 outline; Established = primary tint fill; Trusted = primary fill, white text.
- Optional `ⓘ` opens tooltip: "Based on completed transactions on this platform. Individual feedback is private."
- Shown on browse product cards (producer row), producer public profile (M24), member profile (M25), skills/trade rows where a member is named.
- **Never** show star averages, review counts, or feedback snippets in public UI.

### 3.14 Empty state pattern

```
        [Icon 48px, neutral-300]
        Title (H3)
        Body (Body small, muted)
        [Secondary button]
```

- Vertically centered in content area.
- Max width 320px.
- 24px vertical padding.

### 3.15 Loading skeleton

```
┌─────────────────────────────────┐
│ ████████ ████████████████████   │
│ ██████   ████████               │
│ ████     ████████████           │
└─────────────────────────────────┘
```

- Grey rounded blocks (`neutral-200`).
- Match the layout of the loaded content.
- Subtle pulse animation (1.5s, respects reduced motion).

### 3.15 Error state pattern

```
        [Alert-circle icon 48px, danger]
        Something went wrong
        [Body small explaining what happened]
        [Primary button "Try again"]
```

- Vertically centered.
- Max width 400px.

---

## §3.16 Accessibility baseline

All screens must meet:

**Touch targets**
- Minimum 44×44px for all interactive elements.
- Spacing between tappable elements: at least 8px.

**Focus**
- Visible focus ring on all focusable elements (`:focus-visible`, 2px primary, 2px offset).
- Never `outline: none` without replacement.

**Color contrast**
- Text on backgrounds: minimum 4.5:1 (WCAG AA).
- Large text (18px+ or 14px+ bold): minimum 3:1.
- Interactive element borders on backgrounds: minimum 3:1.

**Semantic HTML**
- Buttons are `<button>`, not `<div>`.
- Links are `<a>`, not `<button>` when navigating.
- Form fields have associated `<label>` (visible or via `aria-label` when visually hidden).
- Headings are `<h1>`, `<h2>`, `<h3>` in logical order (one `<h1>` per page).
- Lists use `<ul>`/`<ol>`.
- Tables use `<table>` with `<th>` for headers.

**Screen reader**
- Icon-only buttons have `aria-label`.
- Images have `alt` (decorative images use `alt=""`).
- Live regions (`aria-live="polite"`) for toasts and dynamic updates.
- Modal dialogs have `role="dialog"` and `aria-labelledby` pointing to the title.
- Confirmation dialogs trap focus and restore it on close.

**Motion**
- All animations respect `pref\ers-reduced-motion: reduce`.
- No flashing or rapid movement.

**Keyboard**
- All interactive elements reachable via Tab.
- Modals trap focus and return on close.
- Escape closes modals and drawers (except during submission).
- Enter/Space activates buttons; Space selects checkboxes.

**Error identification**
- Errors announced to screen readers via `aria-live` or focus shift to the first errored field.
- Error text describes the problem, not just "invalid."

**Language**
- `<html lang="en">`.

**Zoom**
- Layout works at 200% zoom without horizontal scrolling (WCAG 1.4.10).

---

## §3.17 Copy conventions

**Tone**
- Warm, direct, community-oriented.
- Avoid corporate or transactional language ("submit," "transaction\," "user").
- Prefer plain words ("buy," "or\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\der," "member," "producer").
- Short sentences. Active voice.
- Second person ("you") when addressing the member or producer.

**Do / Don't**

| Don't | Do |
|---|---|
| Submit | Save / Confirm / Create |
| Transaction | Order |
| User | Member |
| Error occurred | Something went wrong |
| Invalid input | [Specific message: "Enter a 5-digit ZIP code"] |
| Authentication failed | Couldn't sign in. Check your email and password. |
| Not found | We couldn't find that page. |
| Unauthorized | You don't have access to this page. |

**Empty states**
- Title: "No [items] yet."
- Body: one sentence explaining why, or what to do.
- Optional action: primary path forward.

**Error messages**
- Say what happened + what to do next.
- Example: "This batch is sold out. Queue for the next batch or choose a different date."
- Not: "Error 409."

**Confirmation dialogs (destructive)**
- Title: "Cancel this batch?"
- Body: what will happen + reversibility.
- Example: "This will cancel 3 orders and notify 3 members. This can't be undone."

**Dates and times**
- Dates: "Sat, Nov 14" (no year unless context requires).
- Times: "8:00am" not "8 AM" or "8am".
- Ranges: "8:00–11:00am".

**Money**
- "$8.00" always (two decimals, no space).

**Sentence case for headers and buttons.**
- "Create a batch" not "Create A Batch".
- "Save changes" not "Save Chan\ges".

---

## §3.18 Responsive behavior

**Mobile-first**
- All screens designed at 360–430px width.
- Test at 320px, 375px, 430px.

**Tablet (768px+)**
- Forms become two-column when there's a natural left/right (e.g., form + preview).
- Product cards and batch rows have more padding.
- Sticky CTA can sit inline instead of pinned to bottom.
- Modal becomes centered (not drawer).

**Desktop (1024px+)**
- Member and producer flows: content centered at max-width 640px with generous whitespace.
- Admin: full sidebar layout, content max-width 1200px.

**Images**
- Responsive `srcset` for product images.
- Fixed aspect ratios (1:1 for product thumbnails, 16:9 for banners).

**Typography**
- No font-size changes between breakpoints. Body is 16px everywhere.

---

## §3.19 Print styles

- Producer pickup list (v1.16) needs print styles, but not other screens.
- Print rules: white background, black text, hide navigation, hide sticky CTAs, show full pickup address.
- Not in v1.15 scope — noted for future.

---

**End of Part 1.**

Part 2 (member screens) and Part 3 (producer and admin screens) follow.

**Part 2: Member Screens**

This part covers the member-facing screens. All screens inherit from Part 1 (§1 tokens, §2 layout and navigation, §3 components).

---

## §4 Screen inventory — Member

| # | Screen | Route | Notes |
|---|---|---|---|
| M1 | Sign up | `/signup` | Public |
| M2 | Sign in | `/signin` | Public |
| M3 | Home | `/` | Member home, browse feed, support banner |
| M4 | Browse | `/browse` | Filterable product browse |
| M5 | Product detail | `/p/[slug]` | Batch list, delivery, actions |
| M6 | Checkout | `/checkout` | Quantity, pickup/delivery, note, confirm |
| M7 | Order confirmation | `/order/[ref]/confirmed` | After successful order |
| M8 | My activity | `/me/activity` | Orders, bids, queue entries |
| M9 | Order detail | `/order/[ref]` | Full order view with QR codes |
| M10 | Queue detail | `/me/queue/[ref]` | Queue entry with target date |
| M11 | Bid detail | `/me/bid/[ref]` | Auction bid status |
| M12 | Skills wanted browse | `/skills` | Filterable skills board |
| M13 | Skill entry detail | `/skills/[id]` | Single skill with offer flow |
| M14 | Offer trade flow | `/skills/[id]/offer` | Create trade order |
| M15 | Feedback board | `/feedback` | List, upvote, suggest |
| M16 | Submit feedback | `/feedback/new` | Title, description |
| M17 | Settings | `/settings` | Hub screen |
| M18 | Settings → Profile | `/settings/profile` | Display name, phone, email, ZIP |
| M19 | Settings → SMS preferences | `/settings/sms` | SMS toggles |
| M20 | Settings → Keyword alerts | `/settings/keywords` | List, add, pause, delete |
| M21 | Settings → Payment QR codes | `/settings/qr` | Upload, list, remove |
| M22 | Support the community | modal (from Home) | Funding goal, founder QRs |
| M23 | Notifications (optional v1.15) | `/notifications` | In-app list if enabled |
| M24 | Producer profile (public) | `/producers/[slug]` | Public; tagline, logo, video, trust badge, products |
| M25 | Member profile | `/members/[personId]` | Logged-in members only; display name + trust badge |
| M26 | Rate counterparty | modal on M9 | Double-blind; score + private feedback |
| M27 | Report a problem | `/settings/report-problem` | Private bug report from Settings |
| M28 | Sponsor producers | `/sponsors` | Directory of current market sponsors; sign-in required |
| M29 | Vendor cart | `/cart/[producerId]` | Per-producer lines; homogeneous food **or** livestock; buy-now or trade cart |
| M30 | Vendor checkout | `/cart/[producerId]/checkout` | Multi-line confirm; one fulfillment + payment; group discount preview |
| M31 | Checkout group | `/checkout-group/[id]` | Cart checkout rollup; child orders; At checkout vs Current totals |

Screens M23 is optional — noted as "if enabled" for v1.15. If the founder does not want in-app notifications beyond SMS, it can be omitted.

---

## §5 M1 — Sign up

**Purpose:** New member account creation.

**Layout**
```
┌─────────────────────────────────────────┐
│ ← Sign up                               │
├─────────────────────────────────────────┤
│                                         │
│  Create your account                    │
│                                         │
│  Email address *                        │
│  ┌───────────────────────────────────┐  │
│  │                                   │  │
│  └───────────────────────────────────┘  │
│                                         │
│  Display name *                         │
│  ┌───────────────────────────────────┐  │
│  │                                   │  │
│  └───────────────────────────────────┘  │
│                                         │
│  Phone number *                         │
│  ┌───────────────────────────────────┐  │
│  │ (555) 555-5555                    │  │
│  └───────────────────────────────────┘  │
│  We'll text you when your orders are    │
│  ready.                                 │
│                                         │
│  ZIP code (optional)                    │
│  ┌───────────────────────────────────┐  │
│  │ 62704                             │  │
│  └───────────────────────────────────┘  │
│  Used to show you delivery options.     │
│  You can change this anytime.           │
│                                         │
│  Password *                             │
│  ┌───────────────────────────────────┐  │
│  │                            👁     │  │
│  └───────────────────────────────────┘  │
│  8 characters minimum.                  │
│                                         │
│  [Invite code (if required)]            │
│  ┌───────────────────────────────────┐  │
│  │                                   │  │
│  └───────────────────────────────────┘  │
│                                         │
│  ┌───────────────────────────────────┐  │
│  │         Create account            │  │
│  └───────────────────────────────────┘  │
│                                         │
│  Already have an account? Sign in       │
│                                         │
└─────────────────────────────────────────┘
```

**States**
- **Default:** fields empty.
- **Validation error (inline):** specific field-level error below the offending field, red border.
- **Submitting:** primary button shows spinner, form disabled.
- **Success:** navigate to `/` with toast "Welcome!"

**Actions**
- Show/hide password toggle (eye icon).
- Create account → POST to signup, then verify.
- Sign in link → `/signin`.

**Accessibility**
- All inputs `<label>` associated.
- `aria-required="true"` on required fields.
- Error messages via `aria-describedby` and `aria-invalid`.
- `inputmode="email"` for email, `inputmode="tel"` for phone, `inputmode="numeric"` for ZIP.

**Copy notes**
- "We'll text you when your orders are ready." — explains the SMS opt-in default.
- "Used to show you delivery options." — explains why ZIP is asked without making it mandatory.
- Invite code field only shown if `SystemConfig.invite_code_required = true`.

---

## §6 M2 — Sign in

**Purpose:** Authentication for existing members.

**Layout**
```
┌─────────────────────────────────────────┐
│ ← Sign in                               │
├─────────────────────────────────────────┤
│                                         │
│  Welcome back                           │
│                                         │
│  Email address                          │
│  ┌───────────────────────────────────┐  │
│  │                                   │  │
│  └───────────────────────────────────┘  │
│                                         │
│  Password                               │
│  ┌───────────────────────────────────┐  │
│  │                            👁     │  │
│  └───────────────────────────────────┘  │
│                                         │
│  Forgot password?                       │
│                                         │
│  ┌───────────────────────────────────┐  │
│  │           Sign in                 │  │
│  └───────────────────────────────────┘  │
│                                         │
│  Don't have an account? Sign up         │
│                                         │
└─────────────────────────────────────────┘
```

**States**
- **Default**, **error** (invalid credentials, shown as form-level error above the button), **submitting** (spinner).

**Actions**
- Sign in → POST, create session, redirect to `/`.
- Forgot password → `/forgot-password` (or email flow, v1.15 scope TBD).
- Sign up link.

---

## §7 M3 — Home

**Purpose:** Landing screen with browse feed, support banner, and quick navigation.

**Layout**
```
┌─────────────────────────────────────────┐
│ ☰  Community Food Co-op        🔍       │  Header
├─────────────────────────────────────────┤
│                                         │
│  ┌───────────────────────────────────┐  │
│  │ Support the community         →   │  │  Support banner (if enabled)
│  │ Help cover the cost of running    │  │
│  │ this platform.  $340 of $600      │  │
│  │ ▓▓▓▓▓▓▓▓▓░░░░░░░                   │  │  Progress bar
│  └───────────────────────────────────┘  │
│                                         │
│  ┌───────────────────────────────────┐  │
│  │  Your favorites are back!         │  │  Favorites strip (v1.16 - greyed)
│  │  [img] Rosa's - Milk              │  │  In v1.15, only shown if member
│  │  [img] Sarah's - Eggs             │  │  has ordered before (simplified)
│  └───────────────────────────────────┘  │
│                                         │
│  Browse                                 │
│  [All] [Dairy] [Bread] [Produce] ...    │  Category chips
│                                         │
│  ROSA'S KITCHEN                         │  Producer group
│  Pasture-raised dairy in Springfield    │
│  ┌───────────────────────────────────┐  │
│  │ [img] Raw milk                    │  │  Product card
│  │       1 gallon · $8.00            │  │
│  │       Available Sat, Nov 14       │  │
│  │       Pickup only · 3 dates       │  │
│  └───────────────────────────────────┘  │
│  ┌───────────────────────────────────┐  │
│  │ [img] Fresh butter                │  │
│  │       1 lb · $12.00               │  │
│  │       Sold out                    │  │
│  │       [Queue]                     │  │
│  └───────────────────────────────────┘  │
│                                         │
│  SARAH'S FARM                           │
│  Mixed farm in Northampton              │
│  ┌───────────────────────────────────┐  │
│  │ [img] Farm eggs                   │  │
│  │       1 dozen · $6.00             │  │
│  │       Available Sun, Nov 15       │  │
│  │       Delivery available          │  │
│  └───────────────────────────────────┘  │
│                                         │
│  [Load more producers]                  │
│                                         │
├─────────────────────────────────────────┤
│  🏠      🔍      ⭐      📋      💬      ⚙  │  Bottom nav
└─────────────────────────────────────────┘
```

**States**
- **Default:** support banner (if enabled), favorites strip (if member has history), category chips, producer-grouped product list.
- **Empty (no products at all):** support banner + empty state "No products available yet. Check back soon."
- **Loading:** skeleton for banner, chips, and product groups.
- **Error:** full-screen error with retry.

**Actions**
- Tap support banner → Support modal (M22).
- Footer link **Sponsor producers** → M28.
- Tap category chip → filters the feed (client-side).
- Tap product card → product detail (M5).
- Tap "Queue" on sold-out card → queue entry flow.
- Tap search icon → search overlay (v1.15 scope TBD — may be an inline search).
- Tap **Settings** tab in bottom nav → Settings hub (M17).
- Scroll to load more producers.

**Accessibility**
- Category chips: `role="radiogroup"` with `aria-checked` on the active chip.
- Product cards: `role="button"` with descriptive `aria-label` (product name, price, availability).
- Support banner progress: `role="progressbar"` with `aria-valuenow`, `aria-valuemin`, `aria-valuemax`.

**Copy notes**
- Producer group title in uppercase (producer name).
- Product cards show status inline ("Available Sat, Nov 14" / "Sold out").
- Delivery line: "Pickup only" or "Delivery available" or "Delivery available — $5.00".

---

## §8 M4 — Browse

**Purpose:** Dedicated browse screen with filters and search.

**Layout**
```
┌─────────────────────────────────────────┐
│ ← Browse                                │
├─────────────────────────────────────────┤
│  Sponsor producers                      │  Secondary link → M28
├─────────────────────────────────────────┤
│  ┌───────────────────────────────────┐  │
│  │ 🔍 Search products...             │  │  Search bar
│  └───────────────────────────────────┘  │
│                                         │
│  [All] [Dairy] [Bread] [Produce] [Meat] │  Category chips
│  [Eggs] [Other]                         │
│                                         │
│  Sort: [Recommended ▼]                  │  Sort dropdown
│                                         │
├─────────────────────────────────────────┤
│                                         │
│  ┌───────────────────────────────────┐  │
│  │ [img] Raw milk                    │  │
│  │ Rosa's Kitchen                    │  │
│  │ 1 gallon · $8.00                  │  │
│  │ Available Sat, Nov 14             │  │
│  │ Pickup only · 3 dates             │  │
│  └───────────────────────────────────┘  │
│                                         │
│  ┌───────────────────────────────────┐  │
│  │ [img] Farm eggs                   │  │
│  │ Sarah's Farm                      │  │
│  │ 1 dozen · $6.00                   │  │
│  │ Available Sun, Nov 15             │  │
│  │ Delivery available                │  │
│  └───────────────────────────────────┘  │
│                                         │
│  [Load more]                            │
│                                         │
├─────────────────────────────────────────┤
│  🏠      🔍      ⭐      📋      💬      ⚙  │
└─────────────────────────────────────────┘
```

**Difference from Home**
- Browse is a flat list of products (not grouped by producer).
- Search and filters are more prominent.
- Sort options (Recommended, Newest, Price low-high, Price high-low, Availability).
- Supports "load more" pagination.
- Header has back only (no header actions); reach Settings via bottom nav.

**States**
- **Default, filtered, empty (no results), loading, error.**

**Actions**
- Tap **Sponsor producers** (bar below header) → M28.
- Search input filters (debounced 300ms).
- Category chip filters results.
- Sort dropdown reorders.
- Tap product → product detail.

**Copy**
- Empty state: "No products match your filters." + "Clear filters" link.

---

## §9 M5 — Product detail

**Purpose:** View a product, its available batches, and initiate purchase.

**Layout**
```
┌─────────────────────────────────────────┐
│ ← Raw milk                              │
├─────────────────────────────────────────┤
│  ┌───────────────────────────────────┐  │
│  │                                   │  │  Image carousel
│  │        [Product photo]            │  │
│  │                                   │  │
│  └───────────────────────────────────┘  │
│  ● ○ ○                                  │  Dot indicators
│                                         │
│  Raw milk                               │  H1
│  from Rosa's Kitchen  →                 │  Producer link
│                                         │
│  $8.00 / gallon                         │  Price
│                                         │
│  Raw milk from our pasture-raised       │  Description
│  cows. Sold in 1-gallon glass jugs.     │
│                                         │
│  PICKUP                                 │  Section
│  Springfield, 62704                     │
│  The farm stand                         │
│                                         │
│  DELIVERY                               │  Section
│  ✗ Pickup only — no delivery            │
│    to your ZIP 62704                    │
│    [Update ZIP]                         │
│                                         │
│  READY NOW                              │  Section (food ready_now / §5.22)
│  ┌───────────────────────────────────┐  │
│  │ Sat, Nov 14        3 available    │  │  Batch row (selectable)
│  │ 8:00–11:00am · The farm stand    │  │
│  └───────────────────────────────────┘  │
│  ┌───────────────────────────────────┐  │
│  │ Sun, Nov 15        1 available    │  │
│  │ 8:00–11:00am · The farm stand    │  │
│  └───────────────────────────────────┘  │
│  ┌───────────────────────────────────┐  │
│  │ Mon, Nov 16        Sold out       │  │
│  │ 8:00–11:00am · The farm stand    │  │
│  │ [Queue for next batch]            │  │
│  └───────────────────────────────────┘  │
│                                         │
│  READY NOW                              │  Case 3: single primary card
│  ┌───────────────────────────────────┐  │
│  │ 10 available — on hand now         │  │
│  │ Pick your pickup day at checkout   │  │
│  │ Tue–Sat · The farm stand           │  │
│  └───────────────────────────────────┘  │
│  [ Buy now — choose pickup date ]       │  Sticky CTA (no row selection)
│                                         │
│  No date works?  [Notify me instead]    │
│                                         │
│  ABOUT THIS PRODUCER                    │  Section
│  Rosa's Kitchen                         │
│  Pasture-raised dairy in Springfield.   │
│                                         │
│  Looking for: farm labor, web design    │  Skills wanted
│  [See all]                              │
│                                         │
├─────────────────────────────────────────┤
│  Quantity: [−] 1 [+]                    │  Sticky CTA
│  [ Buy now — Sat, Nov 14 · $8.00 ]      │
└─────────────────────────────────────────┘
```

**States**
- **Open MTO offering (food):** **MADE FOR PICKUP** section — lead time, location/hours, optional units remaining if capped; sticky **Buy now** (optional "Earliest {date}") and **Add to cart** (v1.17 vendor cart, after food labels). No dated batch list for the offering.
- **Open MTO offering (livestock / legacy copy):** **MADE TO ORDER** section — same behavior; livestock unchanged.
- **Food `ready_now` / ready-now rows:** section **READY NOW**; copy stresses on-hand / when-ready handoff. **Livestock / legacy food dated batches:** **AVAILABLE DATES**.
- **Food `ready_now`, pool `member_picks_handoff_date` (Case 3):** one **primary card** with pool **N available**; helper **"On hand now — choose your pickup day at checkout."** Do **not** render N dated rows each showing the same pool count. Optional collapsed **"Upcoming handoff days"** (informational from `pickup_hours` + horizon only; not separate buy targets). Sticky CTA **"Buy now — choose pickup date"**; **no** batch row `aria-pressed` selection. Sold out when pool = 0.
- **Case 3 vs MFP:** never show **MADE FOR PICKUP** on same product (strict one style).
- **Default (available `batch` mode batches):** first available batch pre-selected; sticky CTA reflects selected date. **Not** Case 3 (no row selection).
- **Capacity group (shared pool):** each buyable row shows the **same** group "N available" count; rows the same local day at different locations show distinct window/location lines. Optional informational callout when multiple same-day locations exist ("Other pickups this day: …").
- **Food strict one style:** do not show both MADE FOR PICKUP and READY NOW from opposing listing types on one product after migration.
- **Food products:** bid / place-bid UI **hidden** (livestock unchanged).
- **No open batches or offerings:** available dates section replaced with empty state "No batches open right now." + [Notify me when available].
- **All batches sold out:** batch list shows sold-out rows with queue actions; sticky CTA hidden.
- **Delivery available (ZIP match):** "✓ Delivery available — $X.XX" in delivery section.
- **Delivery unavailable (ZIP mismatch):** "✗ Pickup only — no delivery to your ZIP [zip]. [Update ZIP]"
- **No ZIP set:** "Set your ZIP in settings to check delivery. [Update ZIP]"
- **Loading:** skeleton for image, product info, batch list.
- **Error:** full-screen error.

**Actions**
- Tap image → full-screen carousel.
- Tap producer name → producer public profile (M24).
- Producer row shows **trust badge** (§3.13).
- Tap batch row → select batch.
- Tap queue action on sold-out batch → queue flow.
- Tap "Notify me instead" → creates `ProductSubscription`.
- Tap "See all" skills → skills-wanted browse filtered by producer.
- Quantity stepper: − / + buttons with current quantity between.
- Tap "Buy now" → checkout (M6) single-item path, or **Add to cart** → M29 when vendor cart enabled.
- **Case 3:** **Buy now** → M6 with `offeringBatchId` / anchor batch id + pool flag; no selected dated row.
- **Add to cart** disabled when batch has active bid (same as buy now).

**Accessibility**
- Carousel dots: `aria-label="Image N of M"`.
- Batch rows: `role="button"`, `aria-pressed` for selected, `aria-disabled` for sold out.
- Sticky CTA: `aria-live="polite"` when selection changes (announces new CTA text).
- Quantity stepper: buttons have `aria-label="Decrease quantity"` / `"Increase quantity"`.

**Responsive**
- Tablet+: image left, info right (two columns); batch list below full-width.
- Desktop: max-width 960px centered.

---

## §10 M6 — Checkout

**Purpose:** Confirm quantity, pickup or delivery, and any note before placing the order.

**Layout**
```
┌─────────────────────────────────────────┐
│ ← Checkout                              │
├─────────────────────────────────────────┤
│                                         │
│  ORDER SUMMARY                          │
│  ┌───────────────────────────────────┐  │
│  │ [img] Raw milk                    │  │
│  │ Rosa's Kitchen                    │  │
│  │ 1 gallon · $8.00                  │  │
│  │ Pickup: Sat, Nov 14               │  │
│  │ 8:00–11:00am · The farm stand     │  │
│  └───────────────────────────────────┘  │
│                                         │
│  PICKUP DATE                            │  MTO offering OR food ready_now Case 3
│  Sat, Dec 21 · 8:00–11:00am             │  Selected date + window
│  [ Choose a later date ]                │  Opens calendar/list; disabled
│                                         │  days: before earliest, wrong DOW,
│                                         │  cap-full, beyond horizon
│                                         │
│  QUANTITY                               │
│  [−]  1  [+]                            │
│                                         │
│  FULFILLMENT                            │
│  ┌───────────────────────────────────┐  │
│  │ ◉ Pickup                          │  │  Radio (only pickup if delivery not eligible)
│  │   Sat, Nov 14 · The farm stand    │  │
│  └───────────────────────────────────┘  │
│  ┌───────────────────────────────────┐  │
│  │ ○ Delivery            $5.00       │  │  Radio (if eligible)
│  │   To ZIP 62704                    │  │
│  └───────────────────────────────────┘  │
│  Delivery arrangement made directly     │
│  with the producer after order.         │
│                                         │
│  PAYMENT                                │
│  ┌───────────────────────────────────┐  │
│  │ Cash                              │  │  Radio group
│  │ ◉ Trade                           │  │
│  │ ○ Either                          │  │
│  └───────────────────────────────────┘  │
│                                         │
│  NOTE (OPTIONAL)                        │
│  ┌───────────────────────────────────┐  │
│  │                                   │  │  Textarea
│  └───────────────────────────────────┘  │
│  For trades, describe what you're       │
│  offering.                              │
│                                         │
│  TOTAL                                  │
│  $8.00 + $5.00 delivery = $13.00        │
│                                         │
├─────────────────────────────────────────┤
│  [ Place order ]                        │  Sticky CTA
└─────────────────────────────────────────┘
```

**States**
- **MTO offering checkout:** pickup date section visible; default earliest eligible; picker updates order summary and sticky CTA pickup line.
- **Food ready now, Case 3:** pickup date section **visible** (same calendar/list component as MTO). Default = **earliest eligible** with `lead_time_days = 0`. Disabled days: past calendar days, non-pickup weekdays, beyond horizon, optional day-cap full, pool sold out. Order summary shows chosen handoff date + window. Copy header: **"Pickup day"**; helper: **"This item is on hand now. You're choosing when to pick it up."**
- **Distinction from MTO:** no lead-time banner ("earliest in N days"); optional subtitle contrasts made-for-pickup products in vendor cart warning only.
- **Default (`batch` mode, not Case 3):** pickup preselected if delivery not eligible; otherwise pickup also default (buyer chooses).
- **Delivery eligible:** delivery radio available.
- **Quantity > available:** + stepper disables at max; quantity adjusts automatically if max drops.
- **Trade-only product:** payment radio shows only "Trade."
- **Submitting:** sticky CTA spinner, form disabled.
- **Success:** navigate to Order confirmation (M7).
- **Error:** toast with retry.

**Actions**
- Quantity stepper.
- Fulfillment radio selection (delivery fee updates total live).
- Payment preference radio.
- Note textarea (required for trade — validation shows error if trade selected and note empty).
- Place order → creates order, reserves stock (and MTO day cap when applicable), materializes slice batch when needed, notifies producer.
- **Case 3:** place order → pool lock + optional day-cap lock + **materialize `batch` row** + order create (§5.3).

**Copy notes**
- Delivery fee line shows only when delivery is selected.
- Total line shows breakdown (items + delivery = total).
- Note helper: "For trades, describe what you're offering." — only shown when trade is selected.

**Accessibility**
- Radio groups: `<fieldset>` + `<legend>`.
- Total is a live region (`aria-live="polite"`) so total updates are announced.
- Stepper: `aria-label` on both buttons.
- MTO date picker: disabled days `aria-disabled`; selected pickup date announced via sticky CTA / summary `aria-live="polite"`.

---

## §11 M7 — Order confirmation

**Purpose:** Confirm the order was placed and tell the member what happens next.

**Layout**
```
┌─────────────────────────────────────────┐
│                                         │
│              ✓                          │  Success icon (large, green)
│                                         │
│  Order placed                           │  H1
│                                         │
│  We've notified Rosa's Kitchen.          │  Body
│  They'll accept your order soon.        │
│                                         │
│  ┌───────────────────────────────────┐  │
│  │ Raw milk                          │  │  Order summary card
│  │ 1 gallon · $8.00                  │  │
│  │ Pickup: Sat, Nov 14               │  │
│  │ 8:00–11:00am · The farm stand     │  │
│  └───────────────────────────────────┘  │
│                                         │
│  What happens next                      │  H3
│  1. Rosa's confirms your order          │  Numbered list
│  2. We text you when it's ready         │
│  3. You pick up and pay                 │
│                                         │
│  [View order]                           │  Secondary
│                                         │
├─────────────────────────────────────────┤
│  [ Back to home ]                       │  Primary (or sticky)
└─────────────────────────────────────────┘
```

**States**
- **Success:** as shown.
- **Case 3 ready now:** summary shows member-chosen pickup date/window. **What happens next** — inventory already exists; steps 1–3 unchanged (`ordered → ready → picked_up`). Wording: **"We'll text you when it's ready for pickup on [date]."** (no "being made for your day" language used for MFP).
- **Same-day roving siblings:** when the order's batch belongs to a **capacity group** and other **open** group rows share the same **local pickup date** at different locations, show a **non-blocking warning** below the summary card (e.g. "You're ordering for {location A}. Same day, other pickups for this product: {B, C}."). Not a blocking dialog; **`member_note`** on checkout remains the coordination field. No v1 control to change pickup row after submit.
- **Edge case (delivery):** "They'll contact you to arrange delivery."

**Actions**
- View order → M9.
- Back to home → `/`.
- **Vendor cart checkout (`order_count > 1`):** link to checkout group (M31); copy may reference cart checkout ref.

---

## §11a M29 — Vendor cart

**Purpose:** Hold multiple buy-now (or trade-only) lines for **one producer** before commit. Cart is **homogeneous** by `Product.grouping` (`food` **or** `livestock`).

**Layout (summary):** producer header; line list (product, qty stepper, MTO date picker when applicable, roving row/location picker); subtotal; threshold discount teaser when rule active ("10% off $50+"); sticky **Checkout**. Separate **Trade cart** toggle or entry — no mixed buy-now + trade lines.

**Case 3 (T11.8+):** `CartLine.pickup_local_date` **required** for Case 3 lines at checkout commit; orchestrator materializes one batch row per line before order insert (§5.23).

**Actions:** edit qty/date/row; remove line; checkout → M30. Adding a line from another grouping → new cart session (API rejects mix).

---

## §11b M30 — Vendor checkout

**Purpose:** Validate all lines once; confirm shared fulfillment, payment, optional note; place **VendorCheckoutGroup** + N orders.

**Layout (summary):** line breakdown; MTO multi-date **warning** when multiple pickup dates; discount applied line; **food:** single delivery fee on group; **livestock:** per-order fee preview; total; **Place cart order** (idempotent).

**States:** validation errors per line; all-or-nothing failure toast; success → M31 or M7-style confirmation with group link.

---

## §11c M31 — Checkout group

**Purpose:** Member and producer view of one cart checkout.

**Layout (summary):** `displayRef`, placed date, counterparty name; **At checkout** block (immutable snapshot); **Current** block (recomputed from child orders); per-order rows with status; struck-through cancelled lines.

**Actions:** tap child order → M9 / producer order detail (tag: **Part of cart checkout {ref} · {date}**).

---

## §12 M8 — My activity

**Purpose:** Single place for orders, bids, and queue entries.

**Layout**
```
┌─────────────────────────────────────────┐
│  My activity                            │
├─────────────────────────────────────────┤
│  [Orders (5)] [Bids (2)] [Queue (3)]    │  Tabs
├─────────────────────────────────────────┤
│                                         │
│  Active                                 │  Section (Orders tab)
│  ┌───────────────────────────────────┐  │
│  │ Raw milk · Rosa's Kitchen         │  │  Order row
│  │ 1 gallon · $8.00                  │  │
│  │ Placed Nov 12, 3:42 PM              │  │  Order placed (timeline format)
│  │ Pickup Sat, Nov 14 · [Ready]      │  │  Pickup + status badge
│  └───────────────────────────────────┘  │
│  ┌───────────────────────────────────┐  │
│  │ Butter · Rosa's Kitchen           │  │
│  │ 1 lb · $12.00                     │  │
│  │ Placed Nov 13, 10:15 AM             │  │
│  │ Pickup Sat, Nov 21 · [Ordered]    │  │
│  └───────────────────────────────────┘  │
│                                         │
│  Past                                   │  Section
│  ┌───────────────────────────────────┐  │
│  │ Eggs · Sarah's Farm               │  │
│  │ 1 dozen · $6.00                   │  │
│  │ Placed Oct 10, 2:00 PM              │  │
│  │ Picked up Oct 12 · [Picked up]    │  │
│  └───────────────────────────────────┘  │
│                                         │
├─────────────────────────────────────────┤
│  🏠      🔍      ⭐      📋      💬      ⚙  │
└─────────────────────────────────────────┘
```

**Tabs**
- **Orders:** list of orders grouped by Active / Past. Each order row shows **order placed** date/time on its own line (`Placed` + timeline format), then pickup or picked-up date and status badge.
- **Bids:** active bids (auction open, member is high bidder or not) and past bids (won, lost).
- **Queue:** active queue entries with target date and position.

**States**
- **Empty (per tab):** "No orders yet." / "No active bids." / "Nothing queued."
- **Vendor cart group (`order_count > 1`):** one activity card per **checkout group** with rollup subtotal/discount; drill-down → M31.
- **Loading, error.**

**Actions**
- Tap any row → detail screen (M9, M10, M11, M31 for group cards).
- Pull-to-refresh.

---

## §13 M9 — Order detail

**Purpose:** Full view of an order including QR codes, address (pickup), and actions.

**Layout**
```
┌─────────────────────────────────────────┐
│ ← Order #ORD-7F3K                       │
├─────────────────────────────────────────┤
│                                         │
│  [Ready]                                │  Status badge
│  Part of cart checkout VC-7F3A · Nov 14 │  Link to M31 when checkout_group_id set
│                                         │
│  ┌───────────────────────────────────┐  │
│  │ [img] Raw milk                    │  │
│  │ 1 gallon · $8.00                  │  │
│  └───────────────────────────────────┘  │
│                                         │
│  PICKUP                                 │
│  Sat, Nov 14 · 8:00–11:00am             │
│  The farm stand                         │
│  123 Main St, Springfield, 62704        │  Full address
│  Call when you arrive: 555-555-5555     │  Producer note (if set)
│                                         │
│  PAYMENT                                │
│  Cash ($8.00)                           │  Payment preference
│                                         │
│  PAY THE PRODUCER                       │  Section
│  ┌──────────┐ ┌──────────┐ ┌──────────┐ │  QR code tiles
│  │ Venmo    │ │ Cash App │ │ Monero   │ │  Each opens QR modal
│  └──────────┘ └──────────┘ └──────────┘ │
│  QR codes uploaded by Rosa's Kitchen.   │  Disclaimer
│  Rosa's Kitchen does not verify         │
│  payment destinations.                  │
│                                         │
│  NOTE                                   │  Section (if note exists)
│  "I'll be there around 9am."            │
│                                         │
│  [ Edit order ]                         │  When status = ordered (inline form)
│                                         │
│  TIMELINE                               │  Section
│  ● Order placed          Nov 12 3:42pm  │  Timeline
│  ● Producer accepted     Nov 12 5:10pm  │
│  ● Marked ready          Nov 13 9:00pm  │
│                                         │
├─────────────────────────────────────────┤
│  [ Cancel order ]                       │  Only if cancellable
└─────────────────────────────────────────┘
```

**States**
- **Ordered:** can **edit order** (quantity, note; MTO pickup date; roving MTO same-day location) and cancel; no QR codes needed yet (buyer hasn't been notified of pickup).
- **Ready:** cancel disabled; QR codes shown.
- **Picked up:** cancel disabled; QR codes hidden; "Picked up" badge.
- **Cancelled:** cancel disabled; "Cancelled" badge.
- **Delivery order:** "DELIVERY" section instead of pickup address; shows buyer's ZIP only; "arrange directly with producer".

**Actions**
- **Edit order** (only while `ordered` and batch open): opens inline panel — quantity stepper; note textarea; **MTO:** pickup date picker (`MtoPickupDatePicker`); **roving MTO group:** pickup location select (same local date only). Save → `PATCH /api/orders/[ref]`; toast "Order updated."
- Tap QR code tile → modal with full-size QR + platform name.
- Cancel order (only if cancellable) → confirmation dialog → cancel. 
- Tap producer phone → opens phone dialer (mobile).
- Tap producer address → opens map (mobile), if the platform has geo data (v1.15: no map link — just static text).

**Accessibility**
- Timeline items: `role="list"` with `<li>` per event.
- QR codes: each button has `aria-label` ("Show Venmo QR code").

---

## §14 M10 — Queue detail

**Purpose:** View a queue entry, its target date, and position.

**Layout**
```
┌─────────────────────────────────────────┐
│ ← Queue                                 │
├─────────────────────────────────────────┤
│                                         │
│  Raw milk                               │  H1
│  from Rosa's Kitchen                    │
│                                         │
│  [Waiting]                              │  Status badge
│                                         │
│  TARGET DATE                            │
│  Sat, Nov 21                            │  Specific date (if set)
│                                         │
│  POSITION                               │
│  #3 in line                             │  Or "No specific date — earliest available"
│                                         │
│  QUEUED                                 │
│  Nov 12, 3:42pm                         │
│                                         │
│  WHAT HAPPENS NEXT                      │  Section
│  When a batch matching your date opens, │
│  you'll be promoted to an order and     │
│  notified by text.                      │
│                                         │
├─────────────────────────────────────────┤
│  [ Leave queue ]                        │  Secondary
└─────────────────────────────────────────┘
```

**States**
- **Waiting, notified (promoted), fulfilled, cancelled, expired.**

**Actions**
- Leave queue → confirmation dialog → cancel.

---

## §15 M11 — Bid detail

**Purpose:** View an auction bid's status.

**Layout**
```
┌─────────────────────────────────────────┐
│ ← Bid                                   │
├─────────────────────────────────────────┤
│                                         │
│  Butter                                 │  H1
│  from Rosa's Kitchen                    │
│                                         │
│  [Winning] [Auction ends in 2h 15m]     │  Status + countdown
│                                         │
│  YOUR BID                               │
│  $15.00                                 │
│                                         │
│  CURRENT HIGH BID                       │
│  $15.00 (yours)                         │  Or "$18.00 (outbid)" if not winning
│                                         │
│  LOT                                    │
│  5 bars of butter · Pickup Sat, Nov 21  │
│                                         │
│  WHEN IT CLOSES                         │  Section
│  Highest bidder wins and has 24h to     │
│  confirm.                               │
│                                         │
├─────────────────────────────────────────┤
│  [ View auction ]                       │  Secondary (to product detail/auction)
└─────────────────────────────────────────┘
```

**States**
- **Active (winning):** green "Winning" badge, current high = your bid.
- **Active (outbid):** amber "Outbid" badge, current high shown.
- **Won:** green "Won" badge, "View order" button.
- **Lost:** neutral "Lost" badge.
- **Cancelled:** neutral "Auction cancelled" badge.

---

## §16 M12 — Skills wanted browse

**Purpose:** Browse skill needs posted by producers and offer to trade.

**Layout**
```
┌─────────────────────────────────────────┐
│  Skills wanted                          │
├─────────────────────────────────────────┤
│  ┌───────────────────────────────────┐  │
│  │ 🔍 Search skills...               │  │
│  └───────────────────────────────────┘  │
│                                         │
│  ROSA'S KITCHEN                         │  Producer group
│  ┌───────────────────────────────────┐  │
│  │ ☐ Farm labor                      │  │  Skill entry (selectable)
│  │   Weekend mornings, 3–4 hours     │  │
│  └───────────────────────────────────┘  │
│  ┌───────────────────────────────────┐  │
│  │ ☐ Web design                      │  │
│  │   Need a simple site refresh.     │  │
│  └───────────────────────────────────┘  │
│                                         │
│  SARAH'S FARM                           │
│  ┌───────────────────────────────────┐  │
│  │ ☐ Accounting                      │  │
│  │   Quarterly bookkeeping.          │  │
│  └───────────────────────────────────┘  │
│                                         │
├─────────────────────────────────────────┤
│  1 selected from Rosa's Kitchen         │  Contextual CTA
│  [ Offer trade with selected skills ]   │  (hidden if 0 or >1 producer selected)
└─────────────────────────────────────────┘
```

**States**
- **Default:** list grouped by producer.
- **Selected (one or more from same producer):** contextual CTA appears.
- **Selected from multiple producers:** error toast "Select skills from one producer at a time."
- **Empty:** "No skills wanted right now. Check back soon."
- **Loading, error.**

**Actions**
- Search filters (client-side).
- Checkbox toggles selection.
- Tap skill text → opens skill entry detail (M13) — or tap the checkbox to select for multi-select.
- CTA → offer trade flow (M14).

**Accessibility**
- Checkboxes in a `<fieldset>` per producer group.
- Selection count announced via `aria-live="polite"`.

---

## §17 M13 — Skill entry detail

**Purpose:** View a single skills-wanted entry and start an offer.

**Layout**
```
┌─────────────────────────────────────────┐
│ ← Farm labor                            │
├─────────────────────────────────────────┤
│  ROSA'S KITCHEN                         │
│  Pasture-raised dairy in Springfield    │
│                                         │
│  Farm labor                             │  H1
│  Weekend mornings, 3–4 hours            │
│                                         │
│  ABOUT THIS SKILL                       │
│  Looking for help with morning milking  │
│  on Saturdays and Sundays. Prior farm   │
│  experience welcome but not required.   │
│                                         │
│  OTHER SKILLS FROM ROSA'S               │  Section
│  ┌───────────────────────────────────┐  │
│  │ Web design                        │  │  Related skill entries
│  │ [Add to offer]                    │  │
│  └───────────────────────────────────┘  │
│                                         │
├─────────────────────────────────────────┤
│  [ Offer to trade ]                     │  Primary (or sticky)
└─────────────────────────────────────────┘
```

**Actions**
- "Add to offer" adds this skill to the current offer in progress (goes to M14).
- "Offer to trade" → M14 with this skill.

---

## §18 M14 — Offer trade flow

**Purpose:** Place a trade order referencing one or more skills-wanted entries.

**Layout**
```
┌─────────────────────────────────────────┐
│ ← Offer trade                           │
├─────────────────────────────────────────┤
│                                         │
│  TO                                     │  Section
│  Rosa's Kitchen                         │
│  ┌───────────────────────────────────┐  │
│  │ Farm labor                        │  │  Selected skills
│  │ Web design                        │  │  (removable with ×)
│  └───────────────────────────────────┘  │
│  + Add another skill from Rosa's        │
│                                         │
│  YOUR OFFER                             │  Section
│  ┌───────────────────────────────────┐  │
│  │                                   │  │  Textarea (required)
│  │                                   │  │
│  └───────────────────────────────────┘  │
│  Describe what you can offer. This is   │
│  how the producer will decide whether   │
│  to accept.                             │
│                                         │
│  FULFILLMENT                            │
│  ◉ Pickup   ○ Delivery (if eligible)    │  Radio (delivery only if producer serves buyer's ZIP)
│                                         │
│  FOR                             │  Section
│  This offer is for:                     │
│  [Any of my products] ▼                 │  Select (optional — which product the trade is for)
│                                         │
├─────────────────────────────────────────┤
│  [ Send offer ]                         │  Sticky CTA
└─────────────────────────────────────────┘
```

**States**
- **Default:** one or more skills selected.
- **No skills:** blocked with "Select at least one skill."
- **Note empty:** blocked with "Describe what you can offer."
- **Submitting, success (navigate to order confirmation), error.**

**Notes for v1.15**
- The "FOR" field (which product the trade is for) is optional — the producer and buyer negotiate offline. If the producer requires it, they respond with an offer that specifies the product.
- The order created has `sale_channel = trade`, `skill_wanted_id` (or multiple via `OrderSkillWanted`), `payment_preference = trade`, and may have zero `OrderItems`.

---

## §19 M15 — Feedback board

**Purpose:** Suggest improvements and upvote others.

**Layout**
```
┌─────────────────────────────────────────┐
│  Feedback                     [ + New ] │
├─────────────────────────────────────────┤
│  Sort: [Top ▼]  Filter: [All ▼]         │
├─────────────────────────────────────────┤
│                                         │
│  ┌───────────────────────────────────┐  │
│  │ ▲ 12                              │  │  Upvote button + count
│  │ Waitlist for milk                 │  │  Title
│  │ I'd like to be notified when      │  │  Description snippet
│  │ there's another batch...          │  │
│  │ [Open]                Nov 10      │  │  Status + date
│  └───────────────────────────────────┘  │
│  ┌───────────────────────────────────┐  │
│  │ ▲ 8                               │  │
│  │ Delivery in 62704                 │  │
│  │ ...                               │  │
│  │ [Planned]             Nov 8       │  │  Admin-set status
│  └───────────────────────────────────┘  │
│  ┌───────────────────────────────────┐  │
│  │ ▲ 3                               │  │
│  │ Dark mode                         │  │
│  │ ...                               │  │
│  │ [Open]                Nov 5       │  │
│  └───────────────────────────────────┘  │
│                                         │
│  [Load more]                            │
│                                         │
├─────────────────────────────────────────┤
│  🏠      🔍      ⭐      📋      💬      ⚙  │
└─────────────────────────────────────────┘
```

**States**
- **Default:** items sorted by upvote count.
- **Member has upvoted:** upvote button highlighted (primary tint, filled).
- **Declined items:** greyed out, upvote disabled.
- **Empty:** "No suggestions yet." + "Be the first to suggest an improvement." + [Suggest]
- **Loading, error.**

**Actions**
- Tap ▲ → upvote (or remove vote).
- Tap card → feedback detail (v1.15: expand inline; v1.16 may add dedicated detail screen).
- Tap + New → submit feedback (M16).
- Sort / filter dropdown.

**Accessibility**
- Upvote button: `aria-label="Upvote [title]"`, `aria-pressed` when voted.
- Card as `role="button"`, tap target 44px minimum.

---

## §20 M16 — Submit feedback

**Purpose:** Create a new feedback item.

**Layout**
```
┌─────────────────────────────────────────┐
│ ← Suggest an improvement                │
├─────────────────────────────────────────┤
│                                         │
│  Title *                                │
│  ┌───────────────────────────────────┐  │
│  │                                   │  │
│  └───────────────────────────────────┘  │
│  A short summary. Max 140 characters.   │
│                                         │
│  Description (optional)                 │
│  ┌───────────────────────────────────┐  │
│  │                                   │  │
│  │                                   │  │
│  └───────────────────────────────────┘  │
│  What would you like to see?            │
│                                         │
│  Tip: If you're looking for a specific │  Cross-link
│  product, try keyword alerts instead.  │  (to Settings → Keyword alerts)
│                                         │
├─────────────────────────────────────────┤
│  [ Submit ]                             │  Sticky CTA
└─────────────────────────────────────────┘
```

**States**
- **Default**, **validation** (title empty), **submitting**, **success** (navigate to board with toast).

---

## §21 M17 — Settings hub

**Purpose:** Navigate to individual settings screens.

**Layout**
```
┌─────────────────────────────────────────┐
│  Settings                               │
├─────────────────────────────────────────┤
│                                         │
│  ┌───────────────────────────────────┐  │
│  │ 👤 Profile                    →   │  │  List rows
│  └───────────────────────────────────┘  │
│  ┌───────────────────────────────────┐  │
│  │ 💬 SMS preferences            →   │  │
│  └───────────────────────────────────┘  │
│  ┌───────────────────────────────────┐  │
│  │ 🔔 Keyword alerts          (3) →  │  │  Count badge
│  └───────────────────────────────────┘  │
│  ┌───────────────────────────────────┐  │
│  │ 💳 Payment QR codes        (2) →  │  │
│  └───────────────────────────────────┘  │
│  ┌───────────────────────────────────┐  │
│  │ 🐛 Report a problem           →   │  │  Bugs only — not Feedback
│  └───────────────────────────────────┘  │
│  ┌───────────────────────────────────┐  │
│  │ 📍 My ZIP code      62704     →   │  │  Shows current ZIP
│  └───────────────────────────────────┘  │
│                                         │
├─────────────────────────────────────────┤
│  🏠      🔍      ⭐      📋      💬      ⚙  │
└─────────────────────────────────────────┘
```

**Notes**
- If the member is also a producer, an additional group "Producer settings" appears above with dashboard-related links.
- **Report a problem** opens M27 (private bug channel). Platform ideas stay on the Feedback board (M15/M16).
- **Settings** bottom-nav tab is active on `/settings` and all settings sub-routes.

---

## §21a M27 — Report a problem

**Purpose:** Let members report bugs and broken behavior privately (not on the Feedback board).

**Route:** `/settings/report-problem`

**Layout**
```
┌─────────────────────────────────────────┐
│ ← Report a problem                        │
├─────────────────────────────────────────┤
│  [ Info callout: bugs here; ideas on     │
│    Feedback board; producer Qs on order ] │
│                                         │
│  Summary *                              │
│  ┌───────────────────────────────────┐  │
│  │ Checkout spinner never finishes   │  │
│  └───────────────────────────────────┘  │
│                                         │
│  What happened? *                       │
│  ┌───────────────────────────────────┐  │
│  │ 1. Add item to cart               │  │
│  │ 2. Tap Checkout                   │  │
│  │ 3. Spinner…                       │  │
│  └───────────────────────────────────┘  │
│  Include steps to reproduce.            │
│                                         │
│  Page URL (optional)                    │
│  ┌───────────────────────────────────┐  │
│  │ https://…/cart  (pre-filled)      │  │
│  └───────────────────────────────────┘  │
│                                         │
│  Screenshot (optional)                  │
│  [ Add screenshot ] or thumb + Remove   │
│  One image; resized before upload.      │
│                                         │
├─────────────────────────────────────────┤
│  [ Submit report ]                      │  Sticky CTA
└─────────────────────────────────────────┘
```

**States**
- **Default**, **validation** (title or description empty), **submitting**, **thank-you** (inline — no SMS; link back to Settings).

**Notes**
- No member list of past reports in v1.
- User agent is captured server-side on submit (not shown to the member).
- Screenshot uses the same direct-to-R2 flow as payment QR/product images (client WebP resize; no bytes through API).

---

## §22 M18 — Settings → Profile

**Purpose:** Edit display name, phone, email, ZIP.

**Layout**
```
┌─────────────────────────────────────────┐
│ ← Profile                               │
├─────────────────────────────────────────┤
│                                         │
│  Display name                           │
│  ┌───────────────────────────────────┐  │
│  │ Alice                             │  │
│  └───────────────────────────────────┘  │
│                                         │
│  Email                                  │
│  ┌───────────────────────────────────┐  │
│  │ alice@example.com                 │  │  Read-only display (change requires verification)
│  └───────────────────────────────────┘  │
│  [Change email]                         │
│                                         │
│  Phone                                  │
│  ┌───────────────────────────────────┐  │
│  │ (555) 555-1234                    │  │
│  └───────────────────────────────────┘  │
│                                         │
│  ZIP code                               │
│  ┌───────────────────────────────────┐  │
│  │ 62704                             │  │
│  └───────────────────────────────────┘  │
│  Used to show delivery options.         │
│                                         │
├─────────────────────────────────────────┤
│  [ Save changes ]                       │  Sticky CTA
└─────────────────────────────────────────┘
```

**States**
- **Default, saved (toast), error, invalid ZIP.**

---

## §23 M19 — Settings → SMS preferences

**Purpose:** Toggle SMS categories.

**Layout**
```
┌─────────────────────────────────────────┐
│ ← SMS preferences                       │
├─────────────────────────────────────────┤
│                                         │
│  Order updates                  [ON]    │  Toggle (locked on — transactional)
│  We'll text you when your orders are    │
│  ready, accepted, or cancelled.         │
│  Cannot be disabled.                    │
│                                         │
│  Auction updates                [ON]    │  Toggle (locked on — transactional)
│  When you win an auction or get outbid. │
│  Cannot be disabled.                    │
│                                         │
│  Pickup reminders               [ON]    │  Toggle (transactional-ish)
│  A reminder on the morning of pickup.   │
│                                         │
│  Keyword alerts                 [ON]    │  Toggle (marketing)
│  When products match your keywords.     │
│  Up to 5 per day.                       │
│                                         │
│  Marketing messages             [OFF]   │  Toggle (future — v1.16 batch subscriptions)
│  Batch openings from your favorites.    │
│                                         │
│  Reply STOP to any text to opt out of   │  Footer
│  marketing messages.                    │
│                                         │
├─────────────────────────────────────────┤
│  [ Save ]                               │
└─────────────────────────────────────────┘
```

**Notes**
- Transactional SMS (order updates, auction updates) are shown as locked toggles with the explanation "Cannot be disabled."
- Marketing SMS (keyword alerts, future batch subscriptions) are toggleable.

---

## §24 M20 — Settings → Keyword alerts

**Purpose:** Manage keyword alerts.

**Layout**
```
┌─────────────────────────────────────────┐
│ ← Keyword alerts             [ + New ]  │
├─────────────────────────────────────────┤
│  We'll text you when a new batch or    │
│  skill matches one of these keywords.   │
│  Up to 5 alerts per day.                │
├─────────────────────────────────────────┤
│                                         │
│  ┌───────────────────────────────────┐  │
│  │ milk                        [ON]  │  │  Alert row
│  │ 4 matches last 30 days            │  │  Match count
│  └───────────────────────────────────┘  │
│  ┌───────────────────────────────────┐  │
│  │ butter                      [ON]  │  │
│  │ 2 matches last 30 days            │  │
│  └───────────────────────────────────┘  │
│  ┌───────────────────────────────────┐  │
│  │ goat                        [OFF] │  │  Paused
│  │ 0 matches last 30 days            │  │
│  └───────────────────────────────────┘  │
│                                         │
├─────────────────────────────────────────┤
│  🏠      🔍      ⭐      📋      💬      ⚙  │
└─────────────────────────────────────────┘
```

**Actions**
- + New → inline add (text input + Add button).
- Toggle → pause/resume.
- Long-press or swipe → delete (or trash icon on row).
- Tap row → detail (match history).

**States**
- **Empty:** "No keyword alerts yet." + [Add your first]
- **Adding, deleting.**

---

## §25 M21 — Settings → Payment QR codes

**Purpose:** Upload and manage QR codes for offline payment.

**Layout**
```
┌─────────────────────────────────────────┐
│ ← Payment QR codes           [ + New ]  │
├─────────────────────────────────────────┤
│  Upload QR codes for the payment apps   │
│  you accept. When a buyer places an     │
│  order, they'll see these on the order  │
│  page so they can pay you.              │
│                                         │
│  How to get a QR code:                  │  Help section
│  Open your payment app (Venmo, Cash     │
│  App, PayPal, Monero, or Bitcoin wallet)│
│  → find the "receive" or "QR code"      │
│  screen → save or screenshot it.        │
│  Then upload it here.                   │
│                                         │
├─────────────────────────────────────────┤
│                                         │
│  ┌───────────────────────────────────┐  │
│  │ [qr] Venmo                         │  │  QR tile
│  │      Personal account              │  │  Label
│  │                          [Delete]  │  │
│  └───────────────────────────────────┘  │
│  ┌───────────────────────────────────┐  │
│  │ [qr] Monero                        │  │
│  │      Prefer for privacy            │  │  Note
│  │                          [Delete]  │  │
│  └───────────────────────────────────┘  │
│                                         │
│  (2 of 10 max)                          │  Cap indicator
│                                         │
├─────────────────────────────────────────┤
│  🏠      🔍      ⭐      📋      💬      ⚙  │
└─────────────────────────────────────────┘
```

**Actions**
- + New → opens upload flow:
  1. Select platform (radio: Venmo, Cash App, PayPal, Monero, Bitcoin, Other).
  2. Upload image (file picker).
  3. Preview.
  4. Optional label and note.
  5. Save.
- Delete → confirmation dialog → soft-delete.

**States**
- **Empty:** "No QR codes yet." + [Add your first]
- **Uploading, processing, failed.**

---

## §26 M22 — Support the community (modal)

**Purpose:** Show founder's funding goal and QR codes.

**Layout (modal, from Home)**
```
┌─────────────────────────────────────────┐
│  ✕                                      │
├─────────────────────────────────────────┤
│                                         │
│  Support the community                  │  H1
│                                         │
│  This platform is a community service.  │  Body
│  If you find it useful, you can chip in │
│  to help cover hosting and SMS costs.   │
│                                         │
│  ┌───────────────────────────────────┐  │
│  │ Funding goal                      │  │  Progress section
│  │ $340 of $600 for the next 6 months│  │
│  │ ▓▓▓▓▓▓▓▓▓░░░░░░░                   │  │
│  └───────────────────────────────────┘  │
│                                         │
│  PAY THE FOUNDER                        │
│  ┌──────────┐ ┌──────────┐ ┌──────────┐ │  Founder's QR tiles
│  │ Venmo    │ │ Cash App │ │ Monero   │ │
│  └──────────┘ └──────────┘ └──────────┘ │
│                                         │
│  Contributions are voluntary and do     │  Disclaimer
│  not purchase any goods or services.    │
│  They cover the cost of running the     │
│  platform.                              │
│                                         │
│  [ Close ]                              │
└─────────────────────────────────────────┘
```

**States**
- **Funding disabled:** progress section hidden.
- **No founder QRs:** "Contact the founder for ways to contribute."
- **Available to logged-out visitors** — this modal opens from a public link.

**Actions**
- Tap QR tile → full-size QR modal.
- Close.

---

## §27 M23 — Notifications (optional)

If in-app notifications are enabled in v1.15, this screen lists them. If not, this screen is omitted and notifications are SMS-only.

**Deferred for v1.15 unless explicitly scoped.**

---

## §28 Cross-screen patterns

**Loading and error handling**
- Every data-loading screen uses skeleton placeholders.
- Errors show inline or as toasts; page-load failures show the full-screen error state.
- Network failures never leave a blank screen.

**Back navigation**
- Header back button returns to the previous screen.
- Browser back button works (Next.js router).
- After form submission, the screen navigates forward (not back) to prevent resubmission.

**Deep links**
- Every screen is deep-linkable (shareable URL).
- Deep links from SMS open the specific order/batch/auction.
- If the user isn't logged in, they're redirected to sign-in, then back to the deep link target.

**Empty states are never blank**
- Every list has a contextual empty state with at least a title.
- Every error has a "Try again" or equivalent.

**Pull-to-refresh**
- Enabled on all list screens (Home, Browse, Activity, Feedback, Skills).

**Optimistic updates**
- Upvote on feedback: optimistic (instant), reverted if server rejects.
- Queue leave: optimistic.
- Save settings: not optimistic (wait for server confirmation).

---

## §28a M24 — Producer profile (public)

**Route:** `/producers/[slug]` — **public** (logged-out allowed).

**Layout:** Full-bleed logo banner at top (edge-to-edge within the mobile viewport; `-mx-4` breakout from main `px-4`; ~2:1 aspect, max height ~192px, `object-contain` on a neutral-100 band). No logo: same banner area with large initials on neutral-100 (not a circle avatar). Below: centered display name, **trust badge**, tagline. Optional profile video (inline player). Product grid (same card pattern as browse). Skills wanted summary (logged-in: full list link).

**Actions:** Tap product → M5. No private feedback or scores displayed.

---

## §28b M25 — Member profile

**Route:** `/members/[personId]` — **requires sign-in** (else redirect M2).

**Layout:** Display name, **trust badge**, minimal metadata (member since). No phone/email unless viewing own profile via settings.

---

## §28c M26 — Rate counterparty (modal)

**Entry:** M9 when `status = picked_up` and rating window open.

**Fields:** Star score 1–5 (required), feedback text (optional, both parties). Copy: "Your feedback is private and shown only to [name] after you both submit."

**States:** Blind (waiting on other party), Revealed (show counterparty's score + text on this order only).

---

## §28d M28 — Sponsor producers

**Route:** `/sponsors` — **requires sign-in** (else redirect M2 with `callbackUrl=/sponsors`).

**Purpose:** Directory of producers who currently support the market; links to public producer profiles (M24). Distinct from organic browse — no sponsored product cards on Browse/Home in v1.16.

**Layout**
```
┌─────────────────────────────────────────┐
│ ← Sponsor producers                     │
├─────────────────────────────────────────┤
│  Intro copy (Sponsored ≠ trust badge)   │
│                                         │
│  ┌───────────────────────────────────┐  │
│  │ [logo] Display name  [Sponsored]   │  │
│  │        Tagline…                    │  │
│  │        [Food] [Livestock]          │  │
│  └───────────────────────────────────┘  │
│  … alphabetical list …                  │
├─────────────────────────────────────────┤
│  🏠      🔍      ⭐      📋      💬      ⚙  │
└─────────────────────────────────────────┘
```

**States**
- **Default:** alphabetical list of sponsor-visible producers (§5.12 in `docs/design.md`).
- **Empty:** dashed card; copy that no sponsors are listed; $10/month offline sponsor note for producers; link to Support the community (`/?support=open`, M22).

**Components**
- **Sponsored** chip: amber pill (`bg-amber-100` / `text-amber-900`), separate from trust badge (§3.13).
- Grouping badges: same tokens as browse grouping labels.

**Actions**
- Tap row → M24 (`/producers/{slug}`).
- Back → Browse (header back).

**Entry points**
- M3 footer **Sponsor producers**.
- M4 secondary link below header.

---

**End of Part 2.**

Part 3 (producer and admin screens) follows.

**Part 3: Producer and Admin Screens**

This part covers the producer-facing and admin-facing screens. All screens inherit from Part 1 (§1 tokens, §2 layout and navigation, §3 components).

---

## §29 Screen inventory — Producer

| # | Screen | Route | Notes |
|---|---|---|---|
| P1 | Producer getting started | `/producer/start` | Wizard, shown on first login as producer |
| P2 | Producer dashboard | `/producer` | Landing page, at-a-glance status |
| P3 | Products list | `/producer/products` | All products with batch counts |
| P4 | Product creation — Layer 1 | `/producer/products/new` | Core fields only |
| P5 | Product creation — Layer 2 | `/producer/products/new/advanced` | Optional expansions |
| P6 | Product edit | `/producer/products/[id]/edit` | Same form as creation |
| P7 | Product detail (producer view) | `/producer/products/[id]` | Product + all batches |
| P8 | Batches list | `/producer/batches` | All batches, filterable |
| P9 | Batch creation — single | `/producer/batches/new` | One batch |
| P10 | Batch creation — multi | `/producer/batches/new-week` | Week of batches |
| P11 | Batch management | `/producer/batches/[id]` | Single batch operations |
| P12 | Batch group management | `/producer/batches/group/[event-id]` | Multi-batch group |
| P13 | Orders list | `/producer/orders` | All orders, filterable |
| P14 | Order detail (producer view) | `/producer/orders/[ref]` | Full order, actions |
| P15 | Producer settings | `/producer/settings` | Hub screen |
| P16 | Pickup locations | `/producer/settings/locations` | List, add, edit, remove |
| P17 | Pickup location edit | `/producer/settings/locations/[id]` | Address, hours |
| P18 | Delivery defaults | `/producer/settings/delivery` | Default ZIPs, fee, availability |
| P19 | My plan | `/producer/settings/plan` | Read-only plan status |
| P20 | Skills wanted management | `/producer/settings/skills` | List, add, edit, remove |
| P21 | Auction management (per batch) | `/producer/batches/[id]/auction` | Auction state and actions |
| P22 | Regulars view | v1.16 — deferred | Customer list |
| P24 | Public profile branding | `/producer/settings/profile` | Tagline, slug, logo, profile video |

---

## §30 Screen inventory — Admin

| # | Screen | Route | Notes |
|---|---|---|---|
| A1 | Admin sign in | `/admin/signin` | Separate auth |
| A2 | Triage | `/admin` | Default landing |
| A3 | Users list | `/admin/users` | Members and producers |
| A4 | User detail | `/admin/users/[id]` | Full profile, actions |
| A5 | Stores / products | `/admin/products` | All products, filterable |
| A6 | Batches | `/admin/batches` | All batches, filterable |
| A7 | Orders | `/admin/orders` | Cross-buyer, cross-producer |
| A8 | Order detail (admin) | `/admin/orders/[ref]` | Full timeline, addresses |
| A9 | Auctions | `/admin/auctions` | All auctions |
| A10 | Moderation | `/admin/moderation` | Flagged reviews |
| A11 | Disputes list | `/admin/disputes` | All disputes |
| A12 | Dispute detail | `/admin/disputes/[id]` | Manage, resolve |
| A13 | Feedback | `/admin/feedback` | Status changes, admin notes |
| A13a | Problem reports | `/admin/problem-reports` | Private bug reports; submitter visible |
| A14 | Subscriptions / plans | `/admin/subscriptions` | Producer plan management |
| A15 | Featured placement | `/admin/featured` | v1.16 — deferred |
| A16 | Media | `/admin/media` | Product images, videos, QR codes |
| A17 | Keyword alerts | `/admin/keywords` | Member keyword alerts |
| A18 | Skills wanted | `/admin/skills` | All skills wanted entries |
| A19 | Audit log | `/admin/audit` | Append-only admin actions |
| A20 | System config | `/admin/settings` | Founder only |
| A21 | Transparency panel | `/admin/transparency` | Public metrics (founder + admin view) |
| A22 | Founder transfer | `/admin/settings/founder-transfer` | Founder only |

---

## §31 Producer screens

### P1 — Producer getting started (wizard)

**Purpose:** Guide a new producer through setup. Shown once on first login as producer. Skippable; reappears on next login if incomplete.

**Layout**
```
┌─────────────────────────────────────────┐
│  Set up your store                      │
│  Step 1 of 3                            │  Progress indicator
├─────────────────────────────────────────┤
│                                         │
│  Create your pickup location            │  H1
│                                         │
│  Where will buyers pick up your         │  Body
│  products? You can add more locations   │
│  later.                                 │
│                                         │
│  Label (optional)                       │
│  ┌───────────────────────────────────┐  │
│  │ The farm stand                    │  │
│  └───────────────────────────────────┘  │
│                                         │
│  Street address *                       │
│  ┌───────────────────────────────────┐  │
│  │                                   │  │
│  └───────────────────────────────────┘  │
│                                         │
│  City *                                 │
│  ┌───────────────────────────────────┐  │
│  │                                   │  │
│  └───────────────────────────────────┘  │
│                                         │
│  State *   ZIP *                        │
│  ┌──────┐  ┌────────────────────────┐   │
│  │ IL   │  │ 62704                  │   │
│  └──────┘  └────────────────────────┘   │
│                                         │
│  Pickup hours *                         │
│  Weekly recurring:                      │
│  Saturday: [09:00] to [12:00]  [ + ]    │
│  (add more days)                        │
│                                         │
│  Notes (optional)                       │
│  ┌───────────────────────────────────┐  │
│  │                                   │  │
│  └───────────────────────────────────┘  │
│                                         │
├─────────────────────────────────────────┤
│  [ Skip for now ]       [ Continue ]    │
└─────────────────────────────────────────┘
```

**Steps**
1. **Pickup location** — address + hours.
2. **First product** — name, description, size, category (Food/Livestock), price or trade.
3. **First batch** — mode (batch vs made to order), quantity, close time, pickup date.

**States**
- **Step 1, 2, 3** — progress indicator shows current step.
- **Skippable** — "Skip for now" exits the wizard. On next login as producer, if incomplete, the wizard reopens with the same step.
- **Complete** — after step 3, navigate to Producer dashboard with toast "Your store is ready. Welcome!"

**Actions**
- Continue → next step.
- Skip for now → exit; incomplete state saved.
- Back → previous step (within wizard).

**Copy notes**
- "You can add more locations later" — reduces pressure to get everything perfect.
- "Weekly recurring" — clarifies hours are recurring, not one-off.

**Accessibility**
- Progress indicator: `aria-label="Step 1 of 3"` on the visible text.
- Form fields per §3.3.
- Wizard focused on step change (announce new step heading via `aria-live="polite"`).

---

### P2 — Producer dashboard

**Purpose:** Producer's daily operational view. Landing page for producers.

**Layout**
```
┌─────────────────────────────────────────┐
│  Dashboard                              │
├─────────────────────────────────────────┤
│                                         │
│  NEEDS ATTENTION                        │  Section
│  ┌───────────────────────────────────┐  │
│  │ 3 batches close today             │  │  Attention cards
│  │ [View batches]                    │  │
│  └───────────────────────────────────┘  │
│  ┌───────────────────────────────────┐  │
│  │ 2 orders pending                  │  │
│  │ [View orders]                     │  │
│  └───────────────────────────────────┘  │
│                                         │
│  TODAY                                  │  Section
│  ┌───────────────────────────────────┐  │
│  │ Pickup window: 8:00–11:00am       │  │  Today's pickup
│  │ The farm stand                    │  │
│  │ 5 orders to fulfill               │  │
│  └───────────────────────────────────┘  │
│                                         │
│  THIS WEEK                              │  Section
│  ┌───────────────────────────────────┐  │
│  │ Open batches            7         │  │  Summary card
│  │ Batches ready           2         │  │
│  │ Orders this week        18        │  │
│  │ Revenue this week       $342.00   │  │  Sum of order totals
│  └───────────────────────────────────┘  │
│                                         │
│  QUICK ACTIONS                          │  Section
│  [ + Create batch ]                     │  Primary
│  [ + Create product ]                   │  Secondary
│  [ Create batches for the week ]        │  Secondary
│                                         │
├─────────────────────────────────────────┤
│  📊      📦      📅      📋      ⚙     │  Bottom nav
│  Dash   Products Batches Orders Settings│
└─────────────────────────────────────────┘
```

**States**
- **Empty (new producer, nothing set up):** "Welcome! Create your first product and batch to get started." + CTAs to create product / create batch.
- **Default:** as shown.
- **Loading:** skeletons for sections.

**Actions**
- Tap attention card → relevant screen.
- Tap "View batches" → Batches list.
- Tap "View orders" → Orders list.
- Quick action buttons → respective creation flows.

**Notes**
- "Revenue this week" is informational (sum of order totals for orders in `ready` or `picked_up` state this week). Not actual payments processed — since payments are offline, this is what the producer expects to receive (or has received, if marked picked up). The producer's actual revenue reconciliation happens offline.
- The "Needs attention" section only shows cards when there's something to act on. If nothing needs attention, the section is hidden.

**Accessibility**
- Attention cards are tappable regions with descriptive `aria-label` ("3 batches close today. View batches.").
- Sections use `aria-labelledby` pointing to the section header.

---

### P3 — Products list

**Purpose:** List of all producer's products with batch counts and status.

**Layout**
```
┌─────────────────────────────────────────┐
│  Products                    [ + New ]  │
├─────────────────────────────────────────┤
│  Filter: [Active] [Paused] [All]        │
├─────────────────────────────────────────┤
│                                         │
│  ┌───────────────────────────────────┐  │
│  │ [img] Raw milk                    │  │  Product row
│  │       1 gallon · $8.00            │  │
│  │       [Food]                       │  │  Grouping badge
│  │       3 open batches              │  │  Batch count
│  │       7 orders this week          │  │  Order count
│  └───────────────────────────────────┘  │
│  ┌───────────────────────────────────┐  │
│  │ [img] Fresh butter                │  │
│  │       1 lb · $12.00               │  │
│  │       [Food]                       │  │
│  │       1 open batch                │  │
│  │       2 orders this week          │  │
│  └───────────────────────────────────┘  │
│  ┌───────────────────────────────────┐  │
│  │ [img] Nubian doe                  │  │
│  │       1 each · $250.00            │  │
│  │       [Livestock]                  │  │
│  │       0 open batches · [Paused]    │  │  Paused state
│  │       [Resume]                     │  │
│  └───────────────────────────────────┘  │
│                                         │
├─────────────────────────────────────────┤
│  📊      📦      📅      📋      ⚙     │
└─────────────────────────────────────────┘
```

**States**
- **Empty:** "No products yet. Create your first product to start selling." + [ + Create product ].
- **Loading, error.**

**Actions**
- Tap product → P7 (product detail, producer view).
- Tap "Resume" on paused product → resume.
- Filter tabs.

**Notes**
- Each row shows: image, name, size, price, grouping badge, open batch count, orders this week, **Draft** badge when `draft`, and pause state if paused.
- Grouping badge uses neutral style with the grouping name.

---

### P4 — Product creation — Layer 1 (core)

**Purpose:** Create a product with essential fields only.

**Layout**
```
┌─────────────────────────────────────────┐
│ ← New product                           │
├─────────────────────────────────────────┤
│                                         │
│  Grouping *                             │
│  ┌───────────────────────────────────┐  │
│  │ ◉ Food   ○ Livestock              │  │  Radio
│  └───────────────────────────────────┘  │
│                                         │
│  Product name *                         │
│  ┌───────────────────────────────────┐  │
│  │                                   │  │
│  └───────────────────────────────────┘  │
│                                         │
│  Description                            │
│  ┌───────────────────────────────────┐  │
│  │                                   │  │
│  │                                   │  │
│  └───────────────────────────────────┘  │
│                                         │
│  Size *                                 │
│  ┌──────────────┐  ┌────────────────┐  │
│  │ 1            │  │ gallon    ▼    │  │  Numeric + unit select
│  └──────────────┘  └────────────────┘  │
│  [Unit: each, lb, gallon, dozen, ...]  │
│                                         │
│  Price                                  │
│  ┌───────────────────────────────────┐  │
│  │ $8.00                             │  │  OR leave blank for "trade only"
│  └───────────────────────────────────┘  │
│  Leave blank if this is trade-only.     │
│                                         │
│  ☑ Accept trade                         │  Checkbox
│                                         │
│  Photo                                  │
│  ┌───────────────────────────────────┐  │
│  │ + Add photo                       │  │  Photo uploader
│  └───────────────────────────────────┘  │
│                                         │
├─────────────────────────────────────────┤
│  [ More options → ]                     │  Link to Layer 2
│  [ Publish ]                            │  Primary CTA (lists product)
│  [ Save draft ]                         │  Secondary
└─────────────────────────────────────────┘
```

**Layer 1 fields (the core):**
- Grouping (Food / Livestock) — required.
- Name — required.
- Description — optional.
- Size value + unit — required.
- Price — optional (blank = trade-only).
- Accept trade — checkbox.
- One photo — optional (more photos in Layer 2).

**States**
- **Default, validation error, submitting, success.**
- **Livestock selected:** delivery section is hidden in Layer 2 (livestock delivery is allowed but pickup is default; more on this in Layer 2).

**Actions**
- "More options →" → Layer 2 (P5) with Layer 1 fields preserved.
- **Publish** → validates (same as today's create), sets product `active`, navigates to P7 with toast "Product published. Now create a batch to make it available." **Disabled** while the form fails publish validation (no price > 0, trade, or auction; or size unit `other` without a note). **Also disabled** at the active listing cap (§5.12.1); show P19 blocked copy.
- **Save draft** → saves as `draft`, navigates to P7 with toast "Draft saved. Publish when ready." Draft rules unchanged (price may be blank). **Always allowed**, including at active cap.
- **Save as paused** (when at active cap, optional advanced path) → creates or updates with `status = paused` so the producer can prep a listing without using an active slot (§5.12.1).
- After publish, if no batches exist, prompt to create the first batch.

**Copy notes**
- "Leave blank if this is trade-only." — explains the price field behavior.
- "Now create a batch to make it available." — guides the next step.

**Accessibility**
- Radio group for grouping: `<fieldset>` + `<legend>`.
- Size value input: `inputmode="decimal"`.
- Price input: `inputmode="decimal"`, prefix `$` visually.
- Photo uploader: native file input with `aria-label="Add a photo"` and `accept="image/*"`.

---

### P5 — Product creation — Layer 2 (advanced, optional)

**Purpose:** Optional expansions — more photos, video, delivery settings, batch defaults.

**Layout**
```
┌─────────────────────────────────────────┐
│ ← More options                          │
├─────────────────────────────────────────┤
│                                         │
│  PHOTOS AND VIDEO                       │  Section
│  Up to [6] photos and [1] video.        │  Plan-dependent
│  ┌────┐ ┌────┐ ┌────┐ ┌────┐             │
│  │ +  │ │ +  │ │ +  │ │ +  │  ...        │  Photo grid
│  └────┘ └────┘ └────┘ └────┘             │
│  ┌───────────────────────────────────┐  │
│  │ + Add video (up to 60 seconds)    │  │  Video uploader
│  └───────────────────────────────────┘  │
│                                         │
│  DELIVERY                               │  Section
│  ☐ Offer delivery for this product      │  Checkbox
│  Defaults from your producer settings.  │  Helper
│                                         │
│  Delivery ZIPs (override)               │  Shown only if delivery enabled
│  ┌───────────────────────────────────┐  │
│  │ Use producer default (62704, ...) │  │  Radio: inherit or override
│  │ ○ Override with custom ZIPs       │  │
│  └───────────────────────────────────┘  │
│                                         │
│  Delivery fee (override)                │
│  ┌───────────────────────────────────┐  │
│  │ Use producer default ($5.00)      │  │  Radio: inherit or override
│  │ ○ Override with custom fee        │  │
│  └───────────────────────────────────┘  │
│                                         │
│  BATCH DEFAULTS                         │  Section
│  Default batch quantity                 │
│  ┌───────────────────────────────────┐  │
│  │ 3                                 │  │  Optional
│  └───────────────────────────────────┘  │
│  Pre-fills the quantity when creating   │
│  a batch. Leave blank to skip.          │
│                                         │
├─────────────────────────────────────────┤
│  [ Publish ]  [ Save draft ]            │  Same CTAs as P4 when product is draft
└─────────────────────────────────────────┘
```

**States**
- **Livestock grouping:** delivery section shows "Livestock delivery is available but pickup is the default." Checkbox still present.
- **Free tier:** "Up to 6 photos and 1 video" shown; more available on paid plan with link to plan page.
- **Paid tier:** "Up to 12 photos and 3 videos" shown.
- **Loading, error.**

**Actions**
- Save → returns to product detail (P7).

---

### P6 — Product edit

**Purpose:** Same as P4/P5 but pre-populated. Two-tab view: Core and More options.

**Notes**
- If the product has active batches, editing price affects **new orders only** — existing orders keep their snapshot.
- If the product's auction is open, price is locked (per §5.3).
- **Draft products:** **Publish** and **Save draft** CTAs (same as create). **Publish** is **disabled** until publish validation passes (same rules as P4) and when at active cap. **Save draft** is always available when the draft form is valid. Pause is not available until published.
- **Active/paused products:** **Save** only; pause/unpause from P7 actions. **Unpause** disabled at active cap with P19 blocked copy.
- Delete is not available from edit; delete is available from P7 (product detail) with strong confirmation.
- **Opened after duplicate (`?duplicated=1`):** primary-tint status banner — draft created from duplicate; add photos before publish; media is not copied. Media picker shows empty gallery until the producer uploads new files.

---

### P7 — Product detail (producer view)

**Purpose:** Full view of a product with all its batches.

**Layout**
```
┌─────────────────────────────────────────┐
│ ← Raw milk                    [ ⋯ ]    │  Menu: edit, pause, delete
├─────────────────────────────────────────┤
│  [img] [img] [img]                      │  Photo strip
│                                         │
│  Raw milk                               │
│  [Food] · 1 gallon                      │  Grouping badge + size
│  $8.00 · Accept trade                   │
│                                         │
│  BATCH GROUPS                           │  Section (when multi-batch groups exist)
│  [ Manage batch group · N batches ]     │  → P12
│                                         │
│  BATCHES                                │  Section (`producer-product-batch-list`)
│  ┌───────────────────────────────────┐  │
│  │ [Open]                            │  │  Status inline (tap → P11)
│  │ Opens Sat, Nov 14, 8:00 AM        │  │
│  └───────────────────────────────────┘  │
│  ┌───────────────────────────────────┐  │  Paused batch row
│  │ [Open]  [Paused]                  │  │  Amber border + fill
│  │ Opens Sun, Nov 15, 8:00 AM        │  │  Helper + [Resume]
│  └───────────────────────────────────┘  │
│  ┌─ primary tint · group border ─────┐  │  Multi-batch group (same creation_event_id)
│  │ [Group]              3-batch group │  │
│  │   │ [Open] · Opens Mon…           │  │  Nested rows → P11
│  └───────────────────────────────────┘  │
│                                         │
│  [ + Create batch ]                     │
│  [ Create batches for the week ]        │
│                                         │
│  LOOKING FOR                            │  Skills wanted section
│  Farm labor, Web design                 │
│  [Manage skills]                        │
│                                         │
├─────────────────────────────────────────┤
│  📊      📦      📅      📋      ⚙     │
└─────────────────────────────────────────┘
```

**Actions**
- Tap batch → P11 (batch management).
- Header: **Edit** → P6; **Duplicate product** (secondary outline) → `POST /api/products/{id}/duplicate` → navigates to P6 for the new product with `?duplicated=1` and status toast: draft created; add photos before publish (media is not copied).
- Menu (⋯) → edit, pause, delete (where implemented; duplicate is also on the header).
- **Food product with `food_fulfillment_kind`:** primary CTAs **Add ready-now listing** / **Add made-for-pickup listing** (per kind); secondary **Other listing options…** → Advanced (roving pool / roving MTO).
- **Livestock:** "Create batch" → P9; "Create batches for the week" → P10 (promoted for dated lots).
- "Manage skills" → P20.
- Batch list badges: **Ready now** vs **Made for pickup** (from `batch.mode` + offering/slice). **Create bid** hidden for food.

**States**
- **No batches:** empty state with CTAs.
- **Draft product:** banner "Publish before members can see this product or you can create batches." When stored channels fail publish validation, **Publish product** (actions section) is **disabled** with helper text (e.g. missing price/trade/auction) pointing the producer to **Edit**.
- **Paused product:** badge + banner "This product is paused. Buyers can't see it."
- **After duplicate:** producer lands on P6 for the new draft with an empty media section (no photos or video from the source). Toast reminds them to upload fresh media before publish.

**Producer product batch list notes**
- Lists only non-archived batches (`archived_at` null).
- Rows show lifecycle status (`BatchStatusInline`), **Opens** and **Closes** datetimes (compact `Opens … · Closes …`), and link to P11.
- **Paused** batches (not `cancelled` / `picked_up`): amber border and background, **Paused** pill, helper copy, and inline **Resume** (POST resume API).
- Batches sharing a `creation_event_id` when count > 1 render inside a **group** card with primary tint, **Group** chip, and link to P12; consecutive same-event rows are grouped.
- Standalone batches render as simple bordered rows.

---

### P8 — Batches list

**Purpose:** All batches across all products, filterable.

**Layout**
```
┌─────────────────────────────────────────┐
│  Batches                    [ + New ]   │
├─────────────────────────────────────────┤
│  Filter: [All] [Open] [Closed] [Ready]  │
│           [Picked up] [Cancelled]       │
│                                         │
│  Sort: [Soonest pickup ▼]               │
├─────────────────────────────────────────┤
│                                         │
│  TODAY                                  │  Group by date
│  ┌───────────────────────────────────┐  │
│  │ Raw milk · Sat, Nov 14            │  │  Batch row
│  │ 8:00–11:00am · The farm stand    │  │
│  │ 3 available · 2 orders · [Open]   │  │
│  └───────────────────────────────────┘  │
│  ┌───────────────────────────────────┐  │
│  │ Butter · Sat, Nov 14              │  │
│  │ 8:00–11:00am · The farm stand    │  │
│  │ Sold out · 3 orders · [Open]     │  │
│  └───────────────────────────────────┘  │
│                                         │
│  THIS WEEK                              │
│  ┌───────────────────────────────────┐  │
│  │ Raw milk · Sun, Nov 15            │  │
│  │ ...                               │  │
│  └───────────────────────────────────┘  │
│                                         │
│  LATER                                  │
│  ┌───────────────────────────────────┐  │
│  │ ...                               │  │
│  └───────────────────────────────────┘  │
│                                         │
├─────────────────────────────────────────┤
│  📊      📦      📅      📋      ⚙     │
└─────────────────────────────────────────┘
```

**Notes**
- Batches grouped by date (Today / This Week / Later / Past).
- Tap batch → P11.
- Filter by status.
- Sort by pickup date (default), creation date, product name.

---

### P9 — Batch creation — single

**Purpose:** Create one batch for a product (`batch` mode) or one MTO **offering** (`made_to_order`).

**Layout**

Already drafted in the earlier wireframe example (State A). Summary:
- Product select
- **Food:** Fulfillment style **Ready now** | **Made for pickup** (read-only when product kind set); maps to mode. **Livestock / legacy:** Batch mode radio (Batch / Made to order) + immutability warning
- **Food ready now:** quantity, pickup date default = next location open day, `open_ts` ≈ now, qty preset from `default_batch_quantity`
- **Food ready now — Case 3 ("Buyers choose pickup day"):** sub-toggle or explicit step when `ready_now` — on-hand quantity (pool total); pickup location; listing close pattern; **how far ahead members may pick a day** (`max_pickup_days_ahead`, blank → system 60); **optional max orders per pickup day** (empty by default; fairness only); **pickup date hidden** at create; creates pool with `member_picks_handoff_date = true`, `lead_time_days = 0`. **Default (Case 1)** unchanged.
- **Food made for pickup:** lead time required; optional max per pickup day; P10 week link de-emphasized
- **Advanced** (collapsed): roving shared pool (ready now) or roving MTO shared daily cap (made for pickup)
- Quantity (with contextual helper per mode)
- Pickup location select
- **`batch` mode:** Pickup date picker; pickup hours display (inherited from location) + override link; close-time pattern selector (24h / 12h / explicit); derived close-time display (relative to pickup).
- **`made_to_order` (offering):** **Lead time (days)** — required numeric. Helper: "Members can pick up earliest this many calendar days after they order." **Max units per pickup day** — optional numeric. Helper: "Members cannot pick a day once this many units are already scheduled that day." **Max pickup days ahead** — optional numeric. Helper: "How far ahead members may choose a pickup date (blank uses community default, 60 days)." **Pickup date hidden.** **Listing closes** — explicit datetime or pattern (when orders stop); derived **listing** `close_ts` preview (not pickup-derived). Note in UI that per-order materialized slices still use pickup-relative cutoff at commit.
- **Ordering opens** — optional datetime-local; helper: leave blank to open ~1 minute from now; must be future and before derived close
- Batch notes (v1.16 — greyed in v1.15)
- Primary CTA "Create batch"
- Secondary "Create batches for the week →" link — **`batch` mode** / **ready now** food only; hidden as primary for **made for pickup** food
- **Roving MTO:** under **Advanced** only (not equal to default single-offering path)

**Actions**
- "Create batch" → validates, creates, navigates to P11 (batch management) with toast "Batch created."
- "Create batches for the week" → P10.

**States**
- **Default, validation error, submitting, success, error.**

---

### P10 — Batch creation — multi

**Purpose:** Create multiple **`batch` mode** batches for a week (not used for MTO offerings). Supports **legacy** single-location (per-batch quantity) and **roving capacity group** (multi-location, one shared total quantity).

**Layout**

Already drafted in the earlier wireframe example (State B). Summary:
- Product select
- Batch mode radio (**`batch` mode**; MTO → link to P9)
- **Capacity sharing** toggle or mode (when on: multi-select **pickup locations**; **one total quantity** for the group; preview header "N units total across M pickups"). When off: legacy **quantity per batch** + single pickup location.
- Date range (From / To)
- Frequency (Daily / Weekdays / Specific days)
- Pickup location(s) — single select (legacy) or multi-select (roving)
- Pickup hours warning if days don't match
- Close-time pattern
- **Ordering opens** — optional shared datetime for all batches in the group; same validation as P9; preview rows show per-batch open time when set
- Live preview of all batches being created (each validated individually)
- Primary CTA "Create N batches"

**Actions**
- Live preview updates as fields change.
- "Create N batches" → validates all, creates valid ones, navigates to batch group management (P12) with toast "6 batches created."

**States**
- **Default, preview shown, partial validation warnings, submitting, success.**

**Notes**
- Invalid batches (derived close in past, pickup date in past) show warnings in preview and are skipped on creation.
- The CTA label reflects the number of valid batches ("Create 6 batches").

---

### P11 — Batch management

**Purpose:** Manage a single batch (orders, auction, close early, mark ready, etc.).

**Layout**
```
┌─────────────────────────────────────────┐
│ ← Sat, Nov 14                           │
├─────────────────────────────────────────┤
│  Raw milk                               │
│  [Open]                                 │  Status badge
│                                         │
│  BATCH DETAILS                          │
│  Mode: Batch                            │
│  Quantity: 3                            │
│  Available: 1                           │
│  Ordering opens: Thu, Nov 12 at 8:00am   │
│  Ordering closes: Fri, Nov 13 at 8:00am  │
│  Ready: Sat, Nov 14 at 8:00am           │
│  Pickup: 8:00–11:00am · The farm stand  │
│                                         │
│  ORDERS                                 │  Section
│  ┌───────────────────────────────────┐  │
│  │ Alice · 1 gallon · [Ordered]      │  │  Order row
│  │ Bob · 1 gallon · [Ordered]        │  │
│  └───────────────────────────────────┘  │
│  [View all orders]                      │
│                                         │
│  QUEUE                                  │  Section (if queue exists)
│  3 members waiting for next batch       │
│  [View queue]                           │
│                                         │
│  AUCTION                                │  Section (if auction exists)
│  [No auction]  [Create auction]         │  Or "Auction live: 2 bids"
│                                         │
├─────────────────────────────────────────┤
│  [ Mark ready ]                         │  Primary action
│  [ Close early ]  [ Pause ]  [ Cancel ] │  Secondary actions
│  [ Delete batch ]   [ Archive batch ]   │  When eligible (see Actions)
└─────────────────────────────────────────┘
```

**States**
- **Open (default):** as shown.
- **Sold out:** availability 0; "Sold out" badge; can still close early or mark ready.
- **Closed (past close_ts):** "Close early" disabled; "Mark ready" available.
- **Ready:** status badge "Ready"; "Mark picked up" shown; members have been notified.
- **Picked up:** all orders picked up; no actions except view.
- **Cancelled:** no actions; cancellation reason shown.
- **Paused:** banner "This batch is paused. Buyers can't place new orders."
- **Materialized Case 3 row:** header shows local pickup date; badge **Ready now**; quantity line **"From shared on-hand pool"** with link to P12 group header for **remaining pool** count (not duplicated per row — follow P12 group header rule).
- **Anchor-only row** (if used): producer sees group-level pool on P12; P11 for anchor may show **"Members choose pickup day at checkout"** instead of a fixed pickup date.

**Actions**
- "Mark ready" → confirmation dialog → triggers ready state, notifies members.
- "Close early" → confirmation dialog → batch closes; existing orders unaffected.
- "Pause" → confirmation dialog → new orders blocked; existing orders unaffected; if auction open, cancels auction.
- "Cancel" → confirmation dialog with strong warning → cancels batch, cancels orders, notifies members.
- **"Delete batch"** (secondary danger outline) — shown when batch has **zero orders** and status is `scheduled`, `open`, or `cancelled`. Confirmation: permanent removal, only when no orders. `DELETE /api/batches/{id}` → redirect to product detail (P7).
- **"Archive batch"** (secondary neutral) — shown when delete is not allowed and batch is not archived (typically: has orders, or terminal status `closed` / `ready` / `picked_up`; cancelled with zero orders uses **Delete** instead). Confirmation: hides from producer lists; orders and platform history remain. `POST /api/batches/{id}/archive` → redirect to product detail (P7).
- Mutually exclusive: delete OR archive visible for a given batch state, not both.
- "Create auction" → P21.
- "View orders" → P13 filtered to this batch.
- "View queue" → queue detail (v1.15: read-only list).

---

### P12 — Batch group management

**Purpose:** Manage a group of batches created together (same `creation_event_id`).

**Layout**
```
┌─────────────────────────────────────────┐
│ ← Week of Nov 14                        │
├─────────────────────────────────────────┤
│  Raw milk                               │
│  6 batches created Nov 13 at 3:42pm     │
│  [Group]  32 / 40 remaining             │  Shared pool only on header when pool exists
│                                         │
│  BATCHES                                │
│  ┌───────────────────────────────────┐  │
│  │ Sat, Nov 14    [Open]     2 orders│  │  Batch row
│  └───────────────────────────────────┘  │
│  ┌───────────────────────────────────┐  │
│  │ Sun, Nov 15    [Open]     1 order │  │
│  └───────────────────────────────────┘  │
│  ┌───────────────────────────────────┐  │
│  │ Mon, Nov 16    [Open]     0 orders│  │
│  └───────────────────────────────────┘  │
│  ┌───────────────────────────────────┐  │
│  │ Tue, Nov 17    [Open]     0 orders│  │
│  └───────────────────────────────────┘  │
│  ┌───────────────────────────────────┐  │
│  │ Wed, Nov 18    [Open]     0 orders│  │
│  └───────────────────────────────────┘  │
│  ┌───────────────────────────────────┐  │
│  │ Thu, Nov 19    [Open]     0 orders│  │
│  └───────────────────────────────────┘  │
│                                         │
│  GROUP ACTIONS                          │
│  Cancel, delete, or archive every       │
│  batch at once when each qualifies.     │
│                                         │
│  [ Cancel all batches ]                 │  Danger outline · confirmation dialog
│  [ Delete all batches ]                 │  Danger outline · disabled unless all qualify
│  [ Archive all batches ]                │  Neutral outline · disabled unless all qualify
│                                         │
│  (When Delete all disabled:)            │
│  Delete all is available only when      │
│  every batch has zero orders and is     │
│  scheduled, open, or cancelled          │
│  (3 of 6 qualify). Tap a batch below…   │
│                                         │
│  BATCHES                                │
│  … (batch rows as above) …              │
│                                         │
│  TOTAL                                  │
│  3 orders across 6 batches              │
└─────────────────────────────────────────┘
```

**Notes**
- This screen is only reachable from the batch creation success flow (after P10), the **Batch groups** section on P7, or the **Group** chip on a product batch list row.
- When **`BatchCapacityPool`** exists, show **shared remaining quantity beside the group badge/header only** — do **not** repeat the numeric cap on every batch row (rows show date, location label, status, orders; optional compact "Shared pool" text without duplicating numbers). **Case 3 groups:** header **"N / M remaining (on hand)"**; list materialized per-date rows as they gain orders (same as MTO slices appearing over time).
- Lists only non-archived batches in the group.
- Individual batches are tapped to go to P11.
- **Group actions** section appears above the batch list (same retention rules as P11 per UC-P-26 / §5.3).
- **Cancel all batches** — enabled when at least one batch is cancellable (`scheduled`, `open`, `closed`, or `ready`). Cancels each eligible batch (cascade per §5.3); batches already `picked_up`, `cancelled`, etc. are skipped. Strong destructive confirmation; stays on P12 with inline success message and refreshed counts. `POST /api/batches/group/{creation_event_id}/cancel`.
- **Delete all batches** — enabled only when **every** non-archived batch in the group qualifies for delete (zero orders; status `scheduled`, `open`, or `cancelled`). **All-or-nothing:** if any batch is ineligible, the button is disabled and helper text shows how many qualify (e.g. "3 of 6 qualify"). Destructive confirmation; on success `DELETE /api/batches/group/{creation_event_id}` → navigate to product detail (P7), same as single-batch delete on P11. API returns 422 if called while ineligible.
- **Archive all batches** — enabled only when **every** non-archived batch qualifies for archive (same rules as P11: not delete-eligible; has orders and/or status `closed`, `ready`, `picked_up`, or `cancelled` with orders). **All-or-nothing:** disabled with qualify counts when mixed. Non-destructive confirmation (mentions order history retained); on success `POST /api/batches/group/{creation_event_id}/archive` → navigate to P7. API returns 422 if called while ineligible.
- For mixed groups, helper copy directs the producer to tap individual batches below for per-day delete, archive, or cancel on P11.

---

### P13 — Orders list (producer)

**Purpose:** All producer's orders, filterable by status, batch, date.

**Layout**
```
┌─────────────────────────────────────────┐
│  Orders                                 │
├─────────────────────────────────────────┤
│  Filter: [All] [Ordered] [Ready]        │
│           [Picked up] [Cancelled]       │
│                                         │
│  Sort: [Batch date ▼]                   │
├─────────────────────────────────────────┤
│                                         │
│  TODAY (pickup)                         │  Group by batch date
│  ┌───────────────────────────────────┐  │
│  │ Alice · Raw milk · 1 gallon       │  │  Order row
│  │ Placed Nov 12, 3:42 PM            │  │  Order placed (timeline format)
│  │ Sat, Nov 14 · Pickup · [Ready]    │  │  Pickup date + fulfillment + badge
│  │ Cash                              │  │
│  └───────────────────────────────────┘  │
│  ┌───────────────────────────────────┐  │
│  │ Bob · Butter · 1 lb               │  │
│  │ Placed Nov 12, 4:10 PM            │  │
│  │ Sat, Nov 14 · Delivery · [Ready]  │  │
│  │ Cash · $5 delivery fee            │  │
│  └───────────────────────────────────┘  │
│                                         │
│  NEXT                                   │
│  ┌───────────────────────────────────┐  │
│  │ Carol · Raw milk · 1 gallon       │  │
│  │ Placed Nov 13, 9:05 AM            │  │
│  │ Sun, Nov 15 · Pickup · [Ordered]  │  │
│  │ Trade                             │  │
│  └───────────────────────────────────┘  │
│                                         │
├─────────────────────────────────────────┤
│  📊      📦      📅      📋      ⚙     │
└─────────────────────────────────────────┘
```

**Notes**
- Producer sees only their orders.
- Each row shows: member first name, product, quantity, **order placed** date/time (`Placed` + same format as order detail timeline), batch pickup date, fulfillment method, status badge, payment preference.
- Orders grouped by batch pickup date (Today / Next / Later / Past).
- Tap order → P14.

---

### P14 — Order detail (producer view)

**Purpose:** Full view of an order with actions.

**Layout**
```
┌─────────────────────────────────────────┐
│ ← Order #ORD-7F3K                       │
├─────────────────────────────────────────┤
│  [Ready]                                │  Status badge
│                                         │
│  ┌───────────────────────────────────┐  │
│  │ [img] Raw milk                    │  │  Item
│  │ 1 gallon · $8.00                  │  │
│  └───────────────────────────────────┘  │
│                                         │
│  BUYER                                  │  Section
│  Alice                                  │  First name only
│  📞 555-555-1234                        │  Tappable phone (for pickup arrangement)
│                                         │
│  PICKUP                                 │  Section (or DELIVERY if delivery)
│  Sat, Nov 14 · 8:00–11:00am             │
│  The farm stand                         │
│                                         │
│  PAYMENT                                │  Section
│  Cash ($8.00)                           │
│                                         │
│  NOTE FROM BUYER                        │  Section (if note exists)
│  "I'll be there around 9am."            │
│                                         │
│  TIMELINE                               │  Section
│  ● Order placed          Nov 12 3:42pm  │
│  ● You accepted          Nov 12 5:10pm  │
│  ● Marked ready          Nov 13 9:00pm  │
│                                         │
├─────────────────────────────────────────┤
│  [ Mark picked up ]                     │  Only if Ready
│  [ Cancel order ]                       │  If cancellable
└─────────────────────────────────────────┘
```

**Actions**
- Tap buyer phone → opens dialer (mobile).
- "Mark picked up" → confirmation → order status `picked_up`.
- "Cancel order" → confirmation dialog with reason → cancels order, notifies buyer.

**States**
- **Ordered:** "Mark picked up" not shown (order not ready yet); cancel available.
- **Ready:** "Mark picked up" shown; cancel disabled (order is in progress).
- **Picked up:** no actions.
- **Cancelled:** no actions.

**Note on buyer ZIP for delivery:** for delivery orders, the producer sees the buyer's ZIP (per V-adjacent rules), not a street address. "DELIVERY to buyer in ZIP 62704. Arrange delivery details directly with the buyer."

---

### P15 — Producer settings hub

**Purpose:** Navigate to producer settings screens.

**Layout**
```
┌─────────────────────────────────────────┐
│  Settings                               │
├─────────────────────────────────────────┤
│                                         │
│  ┌───────────────────────────────────┐  │
│  │ 📍 Pickup locations         (2) → │  │
│  └───────────────────────────────────┘  │
│  ┌───────────────────────────────────┐  │
│  │ 🚚 Delivery defaults          →   │  │
│  └───────────────────────────────────┘  │
│  ┌───────────────────────────────────┐  │
│  │ 🔧 Skills wanted            (3) → │  │
│  └───────────────────────────────────┘  │
│  ┌───────────────────────────────────┐  │
│  │ 📋 My plan           [Paid]   →   │  │
│  └───────────────────────────────────┘  │
│                                         │
├─────────────────────────────────────────┤
│  📊      📦      📅      📋      ⚙     │
└─────────────────────────────────────────┘
```

**Notes**
- Producer also has member settings (profile, SMS, keyword alerts, payment QRs, ZIP) — accessible from member settings hub. In v1.15, the producer settings and member settings are separate hubs (producer uses producer nav when in producer mode). A producer who wants to check member settings switches context — v1.16 might add a "Member settings" link in producer settings.

---

### P16 — Pickup locations list

**Purpose:** Manage producer's pickup locations.

**Layout**
```
┌─────────────────────────────────────────┐
│ ← Pickup locations          [ + New ]   │
├─────────────────────────────────────────┤
│                                         │
│  ┌───────────────────────────────────┐  │
│  │ The farm stand                     │  │  Location row
│  │ 123 Main St, Springfield, IL 62704│  │
│  │ Sat 9:00am–12:00pm                │  │  Hours summary
│  │ Used by 5 active products          │  │  Usage count
│  │                         [Edit]     │  │
│  └───────────────────────────────────┘  │
│  ┌───────────────────────────────────┐  │
│  │ The barn                           │  │
│  │ 456 Rural Rd, Springfield, IL 62704│  │
│  │ Wed 5:00pm–7:00pm                 │  │
│  │ Used by 2 active products          │  │
│  │                         [Edit]     │  │
│  └───────────────────────────────────┘  │
│                                         │
└─────────────────────────────────────────┘
```

**Actions**
- Tap [Edit] → P17.
- [ + New ] → P17 with empty form.
- Cannot delete location if any active batches reference it (error on delete attempt).

---

### P17 — Pickup location edit

**Purpose:** Create or edit a pickup location.

**Layout**
```
┌─────────────────────────────────────────┐
│ ← The farm stand                        │
├─────────────────────────────────────────┤
│                                         │
│  Label                                  │
│  ┌───────────────────────────────────┐  │
│  │ The farm stand                    │  │
│  └───────────────────────────────────┘  │
│                                         │
│  Address                                │
│  Street *                               │
│  ┌───────────────────────────────────┐  │
│  │ 123 Main St                       │  │
│  └───────────────────────────────────┘  │
│  City *                                 │
│  ┌───────────────────────────────────┐  │
│  │ Springfield                       │  │
│  └───────────────────────────────────┘  │
│  State *  ZIP *                         │
│  ┌──────┐  ┌────────────────────────┐   │
│  │ IL   │  │ 62704                  │   │
│  └──────┘  └────────────────────────┘   │
│                                         │
│  Pickup hours                           │
│  Saturday                               │
│  [09:00] to [12:00]  [Remove]           │
│  [ + Add another day ]                  │
│                                         │
│  Notes                                  │
│  ┌───────────────────────────────────┐  │
│  │ Enter through the side gate.      │  │
│  └───────────────────────────────────┘  │
│                                         │
├─────────────────────────────────────────┤
│  [ Delete location ]                    │  Only if unused
│  [ Save ]                               │
└─────────────────────────────────────────┘
```

**Notes**
- Hours are recurring weekly (a rule, not specific dates). Per Q8a of the pickup model.
- Producer can add multiple day/time windows.
- Delete blocked if any active batches reference this location.

---

### P18 — Delivery defaults

**Purpose:** Producer-level delivery settings inherited by products.

**Layout**
```
┌─────────────────────────────────────────┐
│ ← Delivery defaults                     │
├─────────────────────────────────────────┤
│                                         │
│  OFFER DELIVERY                         │  Section
│  ☑ Enable delivery for new products     │  Default for new products
│  Each product can override this.        │  Helper
│                                         │
│  DELIVERY AREA                          │  Section
│  ZIP codes you deliver to               │
│  ┌───────────────────────────────────┐  │
│  │ 62704 ×  62705 ×  62707 ×          │  │  Tag input with × to remove
│  │ + Add ZIP                          │  │
│  └───────────────────────────────────┘  │
│                                         │
│  DELIVERY FEE                           │  Section
│  Fee per order                          │
│  ┌───────────────────────────────────┐  │
│  │ $5.00                             │  │  Leave blank for free
│  └───────────────────────────────────┘  │
│                                         │
│  Pickup is always available.            │  Footer note
│  Delivery is optional.                  │
│                                         │
├─────────────────────────────────────────┤
│  [ Save ]                               │
└─────────────────────────────────────────┘
```

**Actions**
- Save → applies new defaults. Existing products without overrides inherit immediately.
- ZIP tag input: comma or Enter to add.

---

### P19 — My plan

**Purpose:** Read-only view of producer's plan, **usage vs limits**, and upgrade path.

**Layout**
```
┌─────────────────────────────────────────┐
│ ← My plan                               │
├─────────────────────────────────────────┤
│                                         │
│  [Free] or [Paid] or [Sponsor benefits] │  Badge(s) from effective tier +
│  Paid through Dec 15, 2026              │  sponsor_through when relevant
│  Sponsor through Jan 10, 2027           │
│                                         │
│  Usage                                  │
│  Active listings: 8 / 10                │  live count vs active_limit
│  Batches: up to 5 per active product    │  show limits from SystemConfig
│                                         │
│  ┌───────────────────────────────────┐  │
│  │ Free plan                         │  │  Plan comparison (values from
│  │ - 6 photos, 1 video, 60s          │  │  SystemConfig defaults §5.12.1)
│  │ - 10 active listings              │  │
│  │ - 5 open batches per product      │  │
│  │                                   │  │
│  │ [Current plan]                    │  │
│  └───────────────────────────────────┘  │
│  ┌───────────────────────────────────┐  │
│  │ Paid / sponsor benefits   ~$10/mo │  │
│  │ - 12 photos, 3 videos, 180s       │  │
│  │ - 50 active listings              │  │
│  │ - 10 open batches per product     │  │
│  │                                   │  │
│  │ [Current plan] ✓                  │  │
│  └───────────────────────────────────┘  │
│                                         │
│  Billed offline by the platform team.   │  Footer note
│  Contact us to upgrade or sponsor.    │
│                                         │
└─────────────────────────────────────────┘
```

**States**
- **Free limits:** Free plan highlighted; active count shown; upgrade CTA when near or at cap.
- **Elevated limits (paid-through or sponsor-through current):** elevated row marked current; show whichever end date applies.
- **Paid tier expired (no sponsor):** "Your paid plan expired on [date]. Existing media preserved; new media and listings follow free limits until you renew."
- **At active cap (not elevated):** usage line shows `10 / 10`; helper: "Pause a listing or contact us to upgrade. You can still save **drafts** or create **paused** listings to prepare new products."

**Blocked states (copy surfaced on P4/P6/P7/P9/P10 when API returns cap errors)**
- **Publish / unpause blocked:** "Active listing limit reached ([count]/[limit]). Pause another product or contact us to upgrade."
- **Batch create blocked:** "Batch limit reached for this product ([count]/[limit]). Cancel or complete a batch first."

**Notes**
- No self-service payment — admin sets paid-through and sponsor-through (A14).
- Limits and counts are server-sourced; UI does not compute caps client-only.
- Do **not** show browse **Sponsored product** slots or featured placement here (deferred / not shipped).

---

### P20 — Skills wanted management

**Purpose:** List, add, edit, remove skills-wanted entries.

**Layout**
```
┌─────────────────────────────────────────┐
│ ← Skills wanted             [ + New ]   │
├─────────────────────────────────────────┤
│  Let the community know what you need.  │  Helper
│  Neighbors with those skills can offer  │
│  to trade.                              │
├─────────────────────────────────────────┤
│                                         │
│  ┌───────────────────────────────────┐  │
│  │ Farm labor                        │  │  Skill row
│  │ Weekend mornings, 3–4 hours       │  │
│  │                          [Edit]   │  │
│  └───────────────────────────────────┘  │
│  ┌───────────────────────────────────┐  │
│  │ Web design                        │  │
│  │ Need a simple site refresh.       │  │
│  │                          [Edit]   │  │
│  └───────────────────────────────────┘  │
│                                         │
│  REMOVED                                │  Section
│  ┌───────────────────────────────────┐  │
│  │ Accounting (removed Nov 1)        │  │  Soft-deleted, greyed
│  └───────────────────────────────────┘  │
│                                         │
├─────────────────────────────────────────┤
│  📊      📦      📅      📋      ⚙     │
└─────────────────────────────────────────┘
```

**Actions**
- + New → form: skill name (required), description (optional, up to 300 chars).
- Edit → same form pre-populated.
- Remove → confirmation → soft-delete (hidden from browse, preserved for existing orders).
- Adding a new entry triggers keyword alerts for matching members.

---

### P21 — Auction management (per batch)

**Purpose:** Create and manage an auction on a specific batch.

**Layout (auction open)**
```
┌─────────────────────────────────────────┐
│ ← Auction · Raw milk                    │
├─────────────────────────────────────────┤
│  [Live]                                 │  Status badge
│  Ends: Fri, Nov 13 at 6:00pm            │  Countdown
│                                         │
│  LOT                                    │  Section
│  3 units of raw milk (batch Sat, Nov 14)│
│  Reserve: $20.00                        │
│                                         │
│  BIDS                                   │  Section
│  ┌───────────────────────────────────┐  │
│  │ Maria L. · $22.00 · 10:30am       │  │  Bid rows: member display name
│  │ Jordan P. · $20.00 · 10:15am      │  │  (links to /members/{personId} when
│  │ Alex R. · $18.00 · 10:02am        │  │  viewer is a logged-in member)
│  └───────────────────────────────────┘  │
│                                         │
│  Current high: $22.00                   │
│  Reserve met: ✓                         │
│                                         │
├─────────────────────────────────────────┤
│  [ Cancel auction ]                     │  With reason
└─────────────────────────────────────────┘
```

**Layout (no auction yet — create)**
```
┌─────────────────────────────────────────┐
│ ← Create auction                        │
├─────────────────────────────────────────┤
│                                         │
│  FOR                                    │  Section
│  Raw milk · batch Sat, Nov 14           │
│                                         │
│  AUCTION QUANTITY *                     │  Section
│  ┌───────────────────────────────────┐  │
│  │ 3                                 │  │  Must be ≤ batch available
│  └───────────────────────────────────┘  │
│  Reserves this stock from the batch.    │
│                                         │
│  RESERVE PRICE                          │  Section
│  ┌───────────────────────────────────┐  │
│  │ $20.00                            │  │  Optional; blank = no reserve
│  └───────────────────────────────────┘  │
│  Bids below this won't win. Leave blank │
│  for no reserve.                        │
│                                         │
│  AUCTION ENDS *                         │  Section
│  ┌───────────────────────────────────┐  │
│  │ Fri, Nov 13 at 6:00pm             │  │  Must be before batch close
│  └───────────────────────────────────┘  │
│                                         │
│  WINNER CONFIRMATION WINDOW             │  Section
│  ┌───────────────────────────────────┐  │
│  │ 24 hours                          │  │  Default; must fit before batch close
│  └───────────────────────────────────┘  │
│  Winner has 24h to confirm or it goes   │
│  to the next bidder.                    │
│                                         │
├─────────────────────────────────────────┤
│  [ Create auction ]                     │
└─────────────────────────────────────────┘
```

**States**
- **No auction:** create form shown.
- **Auction live:** view with bids; cancel available.
- **Auction closed (no winner):** view with "No winner" state.
- **Auction closed (provisional winner):** "Awaiting confirmation from winner."
- **Auction closed (winner confirmed):** "Winner confirmed — order created."
- **Cancelled:** view with cancellation reason.

**Actions**
- Create auction → validates constraints, creates auction, reserves stock.
- Cancel auction → confirmation → cancels, releases stock, notifies bidders.

**Notes**
- Auction quantity is capped by batch available_quantity.
- Auction ends + winner confirmation window must fit before batch close (per V5/T6).
- Auction only on `batch` mode batches (not `made_to_order`).
- Producer bid rows show each bidder's display name (profile link for logged-in members). Member-facing bid UI (M5, M8, M11) does not reveal other bidders' names.

---

## §32 Admin screens

Admin screens are desktop-first (per §2.3) but responsive down to tablet. On mobile, the sidebar collapses to a drawer.

### A1 — Admin sign in

Same pattern as member sign in (M2) but styled for admin context. Separate auth guard. MFA recommended (v1.15: not required; TOTP optional).

---

### A2 — Triage

**Purpose:** Default landing. Aggregates items needing admin attention.

**Layout**
```
┌──────────┬──────────────────────────────────────────┐
│ Sidebar  │  Triage                                  │
│          ├──────────────────────────────────────────┤
│ Triage ● │                                          │
│ Users    │  OPEN ITEMS                              │
│ Stores   │  ┌────────────────────────────────────┐  │
│ Batches  │  │ 3 producer requests awaiting      │  │
│ Orders   │  │ [Review]                           │  │
│ Auctions │  └────────────────────────────────────┘  │
│ Moderate │  ┌────────────────────────────────────┐  │
│ Disputes │  │ 2 disputes open                    │  │
│ Feedback │  │ Oldest: 3 days ago                 │  │
│ Subs     │  │ [Review]                           │  │
│ Featured │  └────────────────────────────────────┘  │
│ Media    │  (no open-item card for product reviews or
│ Keywords │   flagged trust ratings at launch — §9.14)
│ Skills   │  ┌────────────────────────────────────┐  │
│ Audit    │  │ 4 producers past due on plan      │  │
│ Settings │  │ [Review]                           │  │
│          │  └────────────────────────────────────┘  │
│          │  ┌────────────────────────────────────┐  │
│          │  │ 2 trials ending in 7 days         │  │
│          │  │ [Review]                           │  │
│          │  └────────────────────────────────────┘  │
│          │                                          │
│          │  SIGNALS                                 │
│          │  ┌────────────────────────────────────┐  │
│          │  │ 1 aggregation job failure          │  │
│          │  │ [Review]                           │  │
│          │  └────────────────────────────────────┘  │
│          │                                          │
└──────────┴──────────────────────────────────────────┘
```

**Sections**
- Open items (things admins can act on): producer requests, disputes, past-due producers, trials ending soon. **No product-review or flagged-review queue** (transaction trust only — §5.19).
- Signals (informational): bid collusion flags, queue-cancel flags, job failures, SMS delivery rate alerts.

**Actions**
- Tap item → relevant admin screen.

---

### A3 — Users list

**Purpose:** Browse and search members and producers.

**Layout**
```
┌──────────┬──────────────────────────────────────────┐
│ Sidebar  │  Users                                   │
│          ├──────────────────────────────────────────┤
│ Triage   │  ┌────────────────────────────────────┐  │
│ Users ●  │  │ Search by name, email, phone...    │  │
│ Stores   │  └────────────────────────────────────┘  │
│ Batches  │  Filter: [All] [Members] [Producers]     │
│ Orders   │  Status: [Active] [Removed]              │
│ ...      │                                          │
│          │  ┌────────────────────────────────────┐  │
│          │  │ Alice              [Member]        │  │
│          │  │ alice@example.com · 62704          │  │
│          │  │ Joined Nov 1, 2026                 │  │
│          │  └────────────────────────────────────┘  │
│          │  ┌────────────────────────────────────┐  │
│          │  │ Rosa's Kitchen     [Producer][Admin]│ │
│          │  │ rosa@example.com · 62704           │  │
│          │  │ Joined Oct 15, 2026 · 12 orders    │  │
│          │  └────────────────────────────────────┘  │
│          │                                          │
│          │  [Load more]                             │
└──────────┴──────────────────────────────────────────┘
```

**Actions**
- Tap user → A4.
- Search filters by name, email, phone.
- Filter tabs.

---

### A4 — User detail

**Purpose:** Full user profile with admin actions.

**Layout**
```
┌──────────┬──────────────────────────────────────────┐
│ Sidebar  │ ← Rosa's Kitchen                         │
│          ├──────────────────────────────────────────┤
│          │                                          │
│          │  [Producer] [Admin] [Founder]            │  Role badges
│          │  rosa@example.com · (555) 555-5555       │
│          │  Joined Oct 15, 2026                     │
│          │                                          │
│          │  ACTIONS                                 │
│          │  [ Grant producer ]  (if member, not producer) │
│          │  [ Revoke producer ]  (if producer, not founder) │
│          │  [ Remove ]                               │
│          │  [ Promote to admin ] / [Demote]          │
│          │                                          │
│          │  PRODUCER INFO                           │
│          │  Plan: [Paid] · Paid through Dec 2026    │
│          │  [Manage plan]                           │
│          │  3 products · 8 active batches           │
│          │  2 pickup locations                      │
│          │  2 skills wanted                         │
│          │                                          │
│          │  RECENT ORDERS                           │
│          │  ...                                     │
│          │                                          │
│          │  RECENT DISPUTES / ADMIN ACTIONS         │
│          │  ...                                     │
│          │                                          │
│          │  ADMIN LOG (about this user)             │
│          │  ...                                     │
└──────────┴──────────────────────────────────────────┘
```

**Actions**
- **Grant producer** — visible when the user is an active member without the `producer` role. Required reason + confirmation checkbox. Same welcome notifications as approving an application (§9.2.1 contrast table in `docs/design.md`).
- **Revoke producer** — visible when the user has the `producer` role, is not removed, and is not the founder. Required reason + confirmation checkbox. Runs the producer removal cascade (§9.2 item 4 / §9.2.1); keeps the person as a member; does not demote admin.
- **Remove** — full account removal (§9.2). Required reason + confirmation checkbox.
- **Promote / demote admin** — required reason; demote does not remove producer or member access (§9.3).
- Manage plan → A14.
- View orders → A7 filtered to this user.

---

### A5 — Products (admin view)

**Purpose:** All products across producers.

**Notes**
- Similar to P3 but scoped to all producers.
- Filter by producer, grouping (Food / Livestock), status.
- Tap product → view with admin actions (remove media, pause product, remove product).
- List rows show product thumbnail when available (first image or video poster).

---

### A6 — Batches (admin view)

**Purpose:** All batches across all producers. (F3 requirement.)

**Layout**
```
┌──────────┬──────────────────────────────────────────┐
│ Sidebar  │  Batches                                 │
│          ├──────────────────────────────────────────┤
│          │  Filter: [All] [Open] [Closed] [Ready]   │
│          │  Filter by producer: [All ▼]             │
│          │  Filter by date: [This week ▼]           │
│          │  Sort: [Soonest pickup ▼]                │
│          │                                          │
│          │  ┌────────────────────────────────────┐  │
│          │  │ Raw milk · Rosa's Kitchen          │  │
│          │  │ Sat, Nov 14 · 3 available          │  │
│          │  │ [Open] · 2 orders                  │  │
│          │  │ [Cancel batch]                     │  │
│          │  └────────────────────────────────────┘  │
│          │  ...                                     │
└──────────┴──────────────────────────────────────────┘
```

**Actions**
- Filter, sort, search.
- Tap batch → view details (read-only with cancel action).
- Cancel batch (with reason) → cancels batch and cascades (per §9.2-like effects).

---

### A7 — Orders (admin view)

**Purpose:** Cross-buyer, cross-producer order view.

**Notes**
- Similar structure to P13 but across all producers and buyers.
- Full addresses visible (per §9.4 admin access).
- Tap order → A8.

---

### A8 — Order detail (admin view)

**Purpose:** Full order with event timeline, addresses, dispute context.

**Notes**
- Similar to P14 but with full buyer/producer info, pickup address, delivery ZIP, and event timeline including batch events.
- Actions: cancel order (with reason), mark no-show (v1.15 — no-show is only via dispute resolution), link to disputes, **void trust ratings** for the order (reason required, UC-A-20).

---

### A9 — Auctions (admin view)

**Purpose:** All auctions across producers.

**Notes**
- List with status, current high bid, time remaining.
- Cancel action with reason.
- Tap auction → view details (read-only with cancel).

---

### A10 — Moderation (trust abuse — deferred)

**Purpose:** Placeholder for a **future trust-rating abuse queue** (§9.14, §18). **Not launch-blocking.**

**Notes**
- **Launch:** empty state — "No trust rating abuse queue. Use disputes and **void ratings** on order detail (UC-A-20)."
- **No product reviews** to moderate (public review wall is out of scope).
- Post-launch (optional): flagged bilateral ratings, admin review of private feedback text with reason logging.

---

### A11 — Disputes list

**Purpose:** All disputes.

**Notes**
- List with status (open / investigating / resolved / dismissed), category (free-text note in v1.15 — no structured categories), reporter, counterparty, order refs, created date.
- Filter by status.
- Tap dispute → A12.

---

### A12 — Dispute detail

**Purpose:** Manage a dispute.

**Layout**
```
┌──────────┬──────────────────────────────────────────┐
│ Sidebar  │ ← Dispute #D-7F3K                        │
│          ├──────────────────────────────────────────┤
│          │  [Open] · Filed Nov 10                   │
│          │                                          │
│          │  REPORTER                                │
│          │  Alice (member)                          │
│          │  Against: Rosa's Kitchen                 │
│          │                                          │
│          │  NOTE                                    │
│          │  "The butter I picked up was rancid and  │
│          │  the producer hasn't responded..."       │
│          │                                          │
│          │  ORDER REFS                              │
│          │  ORD-7F3K · Raw milk · Nov 10           │
│          │                                          │
│          │  ACTIONS                                 │
│          │  [ Set investigating ]  (with reason)    │
│          │  [ Resolve ]  (with resolution note)     │
│          │  [ Dismiss ]  (with reason)              │
│          │  [ Mark no-show ]                        │
│          │  [ Cancel order ]                        │
│          │                                          │
│          │  RESOLUTION                              │
│          │  (shown once resolved)                   │
└──────────┴──────────────────────────────────────────┘
```

**Notes**
- Resolved disputes cannot be reopened (per §9.2).
- Every action logs `AdminAction` with reason.

---

### A13 — Feedback management

**Purpose:** Review feedback and change status.

**Notes**
- List of feedback items sorted by score descending, filter by status.
- Per item: change status (open / planned / in_progress / done / declined) with reason; edit admin_note (visible to members).
- Cannot delete feedback (transparency).
- **Scope:** platform improvements and feature requests only — not bugs (see A13a).

---

### A13a — Problem reports

**Purpose:** Triage private bug and broken-behavior reports from members.

**Route:** `/admin/problem-reports`

**Layout**
```
┌──────────┬──────────────────────────────────────────┐
│ Sidebar  │  Problem reports                         │
│          │  Filter: All | Open | Investigating | …  │
│          │  ┌────────────────────────────────────┐  │
│          │  │ Checkout spinner…        [Open]    │  │
│          │  │ Alice (alice@…) · 2h ago             │  │
│          │  │ Steps…                               │  │
│          │  │ Page: /cart · UA: …                  │  │
│          │  │ Screenshot: [thumb] Open full image   │  │
│          │  │ Status ▾  Reason…  [Update]          │  │
│          │  │ Internal note…  [Save]               │  │
│          │  └────────────────────────────────────┘  │
└──────────┴──────────────────────────────────────────┘
```

**Notes**
- Newest first; filter by `open | investigating | resolved | closed`.
- Submitter name and email visible (link to user detail) for follow-up — not anonymous like Feedback.
- `admin_note` is internal only (not shown on member screens).
- Status changes and note edits require reason; each logs `AdminAction`.
- No SMS. Reports are never shown on `/feedback`.

---

### A14 — Subscriptions (plans) management

**Purpose:** Manage producer plan states and monitor capacity usage.

**Row fields (minimal)**
- Producer display name + link to profile.
- Stored tier; effective tier; `hasElevatedProducerLimits` (yes/no).
- `paid_through_ts`; `sponsor_through_ts` (when set).
- **Active listings:** `count / limit` (e.g. `12 / 50`).
- Flag when `count > free_max` and not elevated (post-lapse remediation / manual follow-up).

**Notes**
- List of all producers with plan status (free / paid / expired).
- Filter by plan status, past-due, over free cap without elevation.
- Actions per producer:
  - Set sponsor-through date (with reason); `POST /api/admin/producer-plans/{producerId}/sponsor-through`.
  - Set paid-through date (with reason).
  - Set tier to paid (first-time upgrade, with reason).
  - Set tier to free (immediate downgrade, with reason).
- Tier and paid-through changes do not clear sponsor-through unless admin sets sponsor-through explicitly.
- All actions log `AdminAction` and SMS the producer. Ending elevation may trigger LIFO auto-pause on the next plan job (§5.12.1).

---

### A15 — Featured placement (v1.16, deferred)

Not in v1.15 scope. Wireframe for v1.16.

---

### A16 — Media

**Purpose:** All product images, videos, QR codes across the platform.

**Notes**
- Filterable by producer, product, media type.
- Each row shows a preview thumbnail (product image, video poster, or payment QR image) before remove actions.
- Actions: remove (with reason).
- Removing product media updates the product; removing QR code soft-deletes the `PaymentQR`.

---

### A17 — Keyword alerts

**Purpose:** All member keyword alerts (demand signal).

**Notes**
- List of all keyword alerts grouped by keyword (e.g., "milk — 12 members are tracking this").
- Read-only.
- Useful for the founder to see what the community is looking for.

---

### A18 — Skills wanted

**Purpose:** All skills-wanted entries (demand signal).

**Notes**
- List of all skills-wanted entries grouped by producer.
- Read-only.
- Admin cannot edit or remove skills-wanted entries (producer-owned).

---

### A19 — Audit log

**Purpose:** Append-only log of all admin actions.

**Notes**
- List of every admin action with admin_id, action, target, reason, timestamp.
- Filterable by admin, action type, date range.
- Read-only. Not editable or deletable.

---

### A20 — System config (founder only)

**Purpose:** Founder-editable platform settings.

**Layout**
```
┌──────────┬──────────────────────────────────────────┐
│ Sidebar  │  Settings                                │
│          ├──────────────────────────────────────────┤
│          │                                          │
│          │  HOME                                    │
│          │  Home banner text                        │
│          │  ┌────────────────────────────────────┐  │
│          │  │ A community food cooperative       │  │
│          │  └────────────────────────────────────┘  │
│          │                                          │
│          │  SUPPORT MODAL                           │
│          │  ☑ Enabled                               │
│          │  Text                                    │
│          │  ┌────────────────────────────────────┐  │
│          │  │ This platform is a community...    │  │
│          │  └────────────────────────────────────┘  │
│          │  ☑ Show funding goal                     │
│          │  Target: $600.00                         │
│          │  Raised: $340.00                         │
│          │  Period: 6 months                        │
│          │                                          │
│          │  FEEDBACK BOARD                          │
│          │  ☑ Enabled                               │
│          │                                          │
│          │  INVITE CODE                             │
│          │  ☐ Required                              │
│          │  Code: [..........................]      │
│          │                                          │
│          │  NOTIFICATIONS                           │
│          │  Keyword alert rate limit: [5] per day   │
│          │  Digest threshold: [5]                   │
│          │                                          │
│          │  MEDIA CAPS                              │
│          │  Free tier: [6] images, [1] video,       │
│          │  [60s] max video                         │
│          │  Paid tier: [12] images, [3] videos,     │
│          │  [180s] max video                        │
│          │                                          │
│          │  PRODUCER CAPACITY (Phase 1)             │
│          │  Free: [10] active listings, [5] batches │
│          │  per product (non-terminal)              │
│          │  Elevated: [50] active listings, [10]    │
│          │  batches per product                     │
│          │                                          │
│          │  AUCTIONS                                │
│          │  Default confirm window: [24] hours      │
│          │  Min confirm window: [1] hours           │
│          │  Min bid increment: $1.00                │
│          │                                          │
│          │  OTHER                                   │
│          │  Max QR codes per person: [10]           │
│          │  Cart hold duration: [30] minutes        │
│          │                                          │
│          │  [ Save changes ]                        │
└──────────┴──────────────────────────────────────────┘
```

**Notes**
- Founder-only.
- Changes apply immediately (media caps to new uploads only).
- Every save logs `AdminAction`.

---

### A21 — Transparency panel

**Purpose:** Public transparency metrics about producer approvals.

**Layout**
```
┌──────────┬──────────────────────────────────────────┐
│ Sidebar  │  Community transparency                  │
│          ├──────────────────────────────────────────┤
│          │  Last 90 days                            │
│          │                                          │
│          │  ┌──────────┐ ┌──────────┐ ┌──────────┐ │
│          │  │ Appli-   │ │ Approval │ │ Median   │ │
│          │  │ cations  │ │ rate     │ │ time     │ │
│          │  │ 12       │ │ 83%      │ │ 8h       │ │
│          │  └──────────┘ └──────────┘ └──────────┘ │
│          │                                          │
│          │  Approved: 10                            │
│          │  Denied: 2                               │
│          │  Pending: 0                              │
│          │                                          │
│          │  This view is public.                    │
└──────────┴──────────────────────────────────────────┘
```

**Notes**
- Also visible on the member-facing side (public link in footer or Home) — this is the "transparency" the founder promised.
- Metrics: last 90 days; approval rate = approved / (approved + denied); median time-to-decision.
- Does not show individual applicants (privacy).

---

### A22 — Founder transfer

**Purpose:** Transfer the founder role to another admin.

**Layout**
```
┌──────────┬──────────────────────────────────────────┐
│ Sidebar  │  Transfer founder role                   │
│          ├──────────────────────────────────────────┤
│          │  You are currently the founder.          │
│          │  Transferring the founder role means:    │
│          │  - You become a regular admin            │
│          │  - The new founder cannot be demoted     │
│          │  - The new founder can edit settings     │
│          │                                          │
│          │  Select new founder (must be an admin):  │
│          │  ┌────────────────────────────────────┐  │
│          │  │ Select an admin...              ▼  │  │
│          │  └────────────────────────────────────┘  │
│          │                                          │
│          │  Reason                                  │
│          │  ┌────────────────────────────────────┐  │
│          │  │                                    │  │
│          │  └────────────────────────────────────┘  │
│          │                                          │
│          │  [ Transfer founder role ]              │
└──────────┴──────────────────────────────────────────┘
```

**Notes**
- Founder-only.
- Requires reason and a second confirmation.
- Logs `AdminAction`.
- Emails both parties.

---

## §33 Cross-screen patterns (producer and admin)

**Loading and error handling**
- Same patterns as Part 2: skeletons for lists, full-screen error for page-load failures, toasts for action failures.
- Admin tables use skeleton rows while loading.

**Confirmation dialogs**
- All destructive actions (cancel batch, remove user, cancel order, transfer founder) use the confirmation dialog pattern from §3.11 with explicit consequence copy.
- Admin destructive actions always require a reason.

**Forms in admin**
- Drawer on mobile (slides from right), inline edit on desktop.
- Reason fields are textareas, required for destructive actions.

**Batch creation wizard (multi-batch) is the most complex flow**
- Live preview updates as fields change.
- Per-batch validation shown in preview.
- CTA shows valid count ("Create 6 batches").
- On success, navigate to batch group management.

**Admin navigation**
- Sidebar state (expanded/collapsed) persisted in `localStorage`.
- Current section highlighted.
- Sub-sections (e.g., a specific user) don't expand the sidebar; the section (Users) is highlighted.

**Admin search**
- A persistent search box in the admin header for quick navigation to any entity by ID, ref, email, phone.
- Search results are a dropdown with grouped results (Users, Orders, Batches, etc.).

**Producer navigation**
- Producer bottom nav (5 tabs) matches the member nav pattern (icon + label).
- Producer context switching to member context: a small "Switch to member view" link in producer settings (v1.15: not implemented; producer uses producer nav when in producer context, member nav when in member context). If a producer wants to browse as a member, they use the top-of-screen "back to community" link (or equivalent).

**Admin transparency link**
- The transparency panel (A21) is also linked from the public footer or Home banner, so anyone (member, producer, visitor) can view it.

---

## §34 Accessibility baseline (producer and admin)

Extends Part 1 §3.16:

**Admin-specific**
- Sidebar: `<nav>` with `aria-label="Admin navigation"`.
- Current section: `aria-current="page"`.
- Tables: `<table>` with `<th scope="col">`, sortable columns with `aria-sort`.
- Reason fields: `aria-required="true"`.
- Destructive confirmations: focus trap; escape cancels.

**Producer-specific**
- Wizard progress: `aria-label="Step N of M"`; announcement on step change.
- Multi-batch preview: `aria-live="polite"` on the summary line ("6 valid batches, 1 warning").
- Batch mode immutability warning: `aria-describedby` on the radio group.

---

**End of Part 3.**

Part 3 completes the screen inventory. Combined with Part 1 (Foundation) and Part 2 (Member screens), the UI spec covers **v1.16** screens with wireframes and annotations (including M24–M26 producer/member trust profiles and rate modal).
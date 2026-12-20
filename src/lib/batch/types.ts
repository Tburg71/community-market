import type { PickupDayOfWeek } from "@/lib/pickup-location/types";

export const PICKUP_DERIVED_CLOSE_PATTERNS = [
  "24h_before",
  "12h_before",
  "explicit",
] as const;

export type PickupDerivedClosePattern =
  (typeof PICKUP_DERIVED_CLOSE_PATTERNS)[number];

/** Listing closes N calendar days after `open_ts` (MTO offering only). */
export const MTO_LISTING_CLOSE_PATTERNS = [
  "7d_after_open",
  "30d_after_open",
  "60d_after_open",
  "90d_after_open",
  "explicit",
] as const;

export type MtoListingClosePattern =
  (typeof MTO_LISTING_CLOSE_PATTERNS)[number];

export const CLOSE_TIME_PATTERNS = [
  ...PICKUP_DERIVED_CLOSE_PATTERNS,
  ...MTO_LISTING_CLOSE_PATTERNS.filter((p) => p !== "explicit"),
] as const;

export type CloseTimePattern = (typeof CLOSE_TIME_PATTERNS)[number];

export type EffectivePickupWindow = {
  start_ts: string;
  end_ts: string;
  day_of_week: PickupDayOfWeek;
};

export type PickupWindowOverride =
  | { type: "arrange_directly" }
  | { type: "window"; start_ts: string; end_ts: string };

export const BATCH_MODE_IMMUTABLE_MESSAGE =
  "Batch mode cannot be changed after the batch opens. Cancel and recreate to change.";

export const BATCH_CLOSE_IN_PAST_MESSAGE =
  "The close time would be in the past. Pick a later pickup date or adjust the close-time pattern.";

export const BATCH_PICKUP_IN_PAST_MESSAGE = "Pickup must be in the future.";

export const MTO_PICKUP_DATE_FORBIDDEN_MESSAGE =
  "Made-to-order offerings cannot set a pickup date at creation. Members choose pickup when they order.";

export const MTO_LEAD_TIME_REQUIRED_MESSAGE = "Lead time (days) is required.";

export const MTO_PICKUP_WINDOW_OVERRIDE_FORBIDDEN_MESSAGE =
  "Pickup window overrides apply to dated batches only, not made-to-order offerings.";

export const MTO_LISTING_CLOSE_PATTERN_INVALID_MESSAGE =
  "Use a listing close pattern (days after listing opens) or an explicit close time for made to order.";

export const BATCH_SOLD_OUT_MESSAGE = "This batch is sold out.";
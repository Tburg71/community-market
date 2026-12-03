import type { PickupDayOfWeek } from "@/lib/pickup-location/types";

export const CLOSE_TIME_PATTERNS = [
  "24h_before",
  "12h_before",
  "explicit",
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

export const BATCH_SOLD_OUT_MESSAGE = "This batch is sold out.";
import type { BatchMode } from "@prisma/client";

import type {
  MtoListingClosePattern,
  PickupDerivedClosePattern,
} from "./types";

export type MultiBatchFormClosePattern =
  | PickupDerivedClosePattern
  | MtoListingClosePattern;

export const DEFAULT_MTO_MULTI_LISTING_CLOSE: MtoListingClosePattern =
  "60d_after_open";

const PICKUP_ORDER_CLOSE_PATTERNS = new Set<string>([
  "24h_before",
  "12h_before",
]);

/** Normalize close pattern when toggling roving pickup on the multi-batch form. */
export function closePatternAfterCapacitySharingToggle(
  enablingSharing: boolean,
  mode: BatchMode,
  closePattern: MultiBatchFormClosePattern,
): MultiBatchFormClosePattern {
  if (mode !== "made_to_order") {
    return closePattern;
  }
  if (PICKUP_ORDER_CLOSE_PATTERNS.has(closePattern)) {
    return DEFAULT_MTO_MULTI_LISTING_CLOSE;
  }
  if (!enablingSharing && closePattern === "explicit") {
    return DEFAULT_MTO_MULTI_LISTING_CLOSE;
  }
  return closePattern;
}
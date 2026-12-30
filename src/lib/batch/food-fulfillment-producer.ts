import type { BatchMode, FoodFulfillmentKind, ProductGrouping } from "@prisma/client";

import { addCalendarDaysYmd } from "@/lib/batch/multi-batch-dates";
import { isPickupHoursDay } from "@/lib/batch/mto-eligible-pickup-dates";
import { timezoneForUsState } from "@/lib/batch/state-timezone";
import type { PickupHoursWindow } from "@/lib/pickup-location/types";
import { localDateKeyInTimeZone } from "@/lib/sms/member-local-time";
import type { FoodListingStyle } from "@/lib/product/food-fulfillment-kind";

export type BatchCreateProductMeta = {
  id: string;
  name: string;
  grouping: ProductGrouping;
  foodFulfillmentKind: FoodFulfillmentKind | null;
  defaultBatchQuantity: number | null;
};

export function producerBidUiAllowed(grouping: ProductGrouping): boolean {
  return grouping === "livestock";
}

export function foodUsesFulfillmentStyleUi(product: Pick<BatchCreateProductMeta, "grouping">): boolean {
  return product.grouping === "food";
}

export function isLegacyFoodProduct(product: BatchCreateProductMeta): boolean {
  return product.grouping === "food" && product.foodFulfillmentKind == null;
}

export function batchModeForFoodStyle(style: FoodListingStyle): BatchMode {
  return style === "ready_now" ? "batch" : "made_to_order";
}

export function producerListingBadgeLabel(style: FoodListingStyle): string {
  return style === "ready_now" ? "Ready now" : "Made for pickup";
}

/** Next calendar day (in producer TZ) when the location is open, searching up to 14 days. */
export function nextOpenPickupDateYmd(input: {
  now: Date;
  usState: string;
  pickupHours: PickupHoursWindow[];
}): string | null {
  const timeZone = timezoneForUsState(input.usState);
  let cursor = localDateKeyInTimeZone(timeZone, input.now);
  for (let i = 0; i < 14; i += 1) {
    if (isPickupHoursDay(cursor, input.pickupHours, timeZone)) {
      return cursor;
    }
    cursor = addCalendarDaysYmd(cursor, 1);
  }
  return null;
}

export function resolveFoodBatchCreateStyle(input: {
  product: BatchCreateProductMeta;
  styleParam?: string | null;
}): FoodListingStyle | null {
  if (input.product.grouping !== "food") {
    return null;
  }
  if (input.product.foodFulfillmentKind != null) {
    return input.product.foodFulfillmentKind;
  }
  if (input.styleParam === "ready_now" || input.styleParam === "made_for_pickup") {
    return input.styleParam;
  }
  return "ready_now";
}

export function defaultReadyNowQuantity(product: BatchCreateProductMeta): number {
  const qty = product.defaultBatchQuantity;
  if (qty != null && qty > 0) return qty;
  return 3;
}

export function foodBatchCreateCtaCopy(kind: FoodFulfillmentKind): {
  primaryLabel: string;
  primaryHref: (productId: string) => string;
} {
  if (kind === "ready_now") {
    return {
      primaryLabel: "Add ready-now listing",
      primaryHref: (productId) =>
        `/producer/batches/new?productId=${productId}&style=ready_now`,
    };
  }
  return {
    primaryLabel: "Add made-for-pickup listing",
    primaryHref: (productId) =>
      `/producer/batches/new?productId=${productId}&style=made_for_pickup`,
  };
}
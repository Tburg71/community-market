import type { Batch, BatchMode, FoodFulfillmentKind, ProductGrouping } from "@prisma/client";
import type { Prisma } from "@prisma/client";

import { isMtoOfferingBatch } from "@/lib/batch/mto-slice";

export const FOOD_FULFILLMENT_KIND_VALUES = [
  "ready_now",
  "made_for_pickup",
] as const satisfies readonly FoodFulfillmentKind[];

export type FoodListingStyle = "ready_now" | "made_for_pickup";

const NON_TERMINAL_BATCH_STATUSES = [
  "scheduled",
  "open",
  "closed",
  "ready",
] as const;

export const FOOD_FULFILLMENT_KIND_LIVESTOCK_ERROR =
  "Food fulfillment kind is only allowed on food products";

export const FOOD_FULFILLMENT_OPPOSING_LISTING_ERROR =
  "This product uses a single food fulfillment style. Finish or cancel opposing listings before adding this listing type.";

/** Classify a batch row for strict one-style checks (§5.22 / UC-SC-146). */
export function foodListingStyleFromBatch(
  batch: Pick<Batch, "mode" | "sourceOfferingBatchId">,
): FoodListingStyle | null {
  if (isMtoOfferingBatch(batch)) {
    return "made_for_pickup";
  }
  if (batch.mode === "batch" && batch.sourceOfferingBatchId == null) {
    return "ready_now";
  }
  return null;
}

export function foodListingStyleForIntendedBatch(input: {
  mode: BatchMode;
  sourceOfferingBatchId?: string | null;
}): FoodListingStyle | null {
  return foodListingStyleFromBatch({
    mode: input.mode,
    sourceOfferingBatchId: input.sourceOfferingBatchId ?? null,
  });
}

export function foodFulfillmentKindForGrouping(input: {
  grouping: ProductGrouping;
  foodFulfillmentKind?: FoodFulfillmentKind | null;
}):
  | { ok: true; value: FoodFulfillmentKind | null }
  | { ok: false; error: string; field: "foodFulfillmentKind" } {
  const kind = input.foodFulfillmentKind ?? null;
  if (input.grouping === "livestock" && kind != null) {
    return {
      ok: false,
      error: FOOD_FULFILLMENT_KIND_LIVESTOCK_ERROR,
      field: "foodFulfillmentKind",
    };
  }
  return { ok: true, value: input.grouping === "food" ? kind : null };
}

export function opposingFoodListingStyle(
  style: FoodListingStyle,
): FoodListingStyle {
  return style === "ready_now" ? "made_for_pickup" : "ready_now";
}

/**
 * UC-SC-146 — block a new listing that conflicts with `product.food_fulfillment_kind`
 * while non-terminal opposing-style batches exist (wired to batch create in T11.4).
 */
export async function assertFoodFulfillmentListingAllowed(
  tx: Prisma.TransactionClient,
  input: {
    productId: string;
    foodFulfillmentKind: FoodFulfillmentKind | null;
    intendedMode: BatchMode;
    sourceOfferingBatchId?: string | null;
  },
): Promise<void> {
  const productKind = input.foodFulfillmentKind;
  const newStyle = foodListingStyleForIntendedBatch({
    mode: input.intendedMode,
    sourceOfferingBatchId: input.sourceOfferingBatchId,
  });
  if (productKind == null || newStyle == null) {
    return;
  }

  const requiredStyle: FoodListingStyle =
    productKind === "ready_now" ? "ready_now" : "made_for_pickup";

  if (newStyle !== requiredStyle) {
    throw Object.assign(new Error(FOOD_FULFILLMENT_OPPOSING_LISTING_ERROR), {
      status: 422,
    });
  }

  const opposing = opposingFoodListingStyle(requiredStyle);
  const existing = await tx.batch.findMany({
    where: {
      productId: input.productId,
      archivedAt: null,
      status: { in: [...NON_TERMINAL_BATCH_STATUSES] },
    },
    select: { mode: true, sourceOfferingBatchId: true },
  });

  for (const row of existing) {
    if (foodListingStyleFromBatch(row) === opposing) {
      throw Object.assign(new Error(FOOD_FULFILLMENT_OPPOSING_LISTING_ERROR), {
        status: 422,
      });
    }
  }
}
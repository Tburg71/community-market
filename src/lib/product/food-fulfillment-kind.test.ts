import { describe, expect, it, vi } from "vitest";

import {
  assertFoodFulfillmentListingAllowed,
  FOOD_FULFILLMENT_KIND_LIVESTOCK_ERROR,
  FOOD_FULFILLMENT_OPPOSING_LISTING_ERROR,
  foodFulfillmentKindForGrouping,
  foodListingStyleForIntendedBatch,
  foodListingStyleFromBatch,
} from "@/lib/product/food-fulfillment-kind";

describe("food fulfillment kind validation", () => {
  it("allows null kind on food and any grouping livestock", () => {
    expect(
      foodFulfillmentKindForGrouping({
        grouping: "food",
        foodFulfillmentKind: null,
      }).ok,
    ).toBe(true);
    expect(
      foodFulfillmentKindForGrouping({
        grouping: "livestock",
        foodFulfillmentKind: null,
      }).ok,
    ).toBe(true);
  });

  it("rejects non-null kind on livestock (validation matrix)", () => {
    const result = foodFulfillmentKindForGrouping({
      grouping: "livestock",
      foodFulfillmentKind: "ready_now",
    });
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.error).toBe(FOOD_FULFILLMENT_KIND_LIVESTOCK_ERROR);
    }
  });

  it("classifies batch rows for strict one-style checks", () => {
    expect(
      foodListingStyleFromBatch({
        mode: "batch",
        sourceOfferingBatchId: null,
      }),
    ).toBe("ready_now");
    expect(
      foodListingStyleFromBatch({
        mode: "made_to_order",
        sourceOfferingBatchId: null,
      }),
    ).toBe("made_for_pickup");
    expect(
      foodListingStyleFromBatch({
        mode: "batch",
        sourceOfferingBatchId: "offering_1",
      }),
    ).toBeNull();
    expect(
      foodListingStyleForIntendedBatch({
        mode: "made_to_order",
        sourceOfferingBatchId: null,
      }),
    ).toBe("made_for_pickup");
  });
});

describe("assertFoodFulfillmentListingAllowed (UC-SC-146)", () => {
  it("blocks made-for-pickup offering on ready_now product", async () => {
    const findMany = vi.fn().mockResolvedValue([]);
    const tx = { batch: { findMany } };
    await expect(
      assertFoodFulfillmentListingAllowed(tx as never, {
        productId: "prod_1",
        foodFulfillmentKind: "ready_now",
        intendedMode: "made_to_order",
        sourceOfferingBatchId: null,
      }),
    ).rejects.toMatchObject({
      message: FOOD_FULFILLMENT_OPPOSING_LISTING_ERROR,
      status: 422,
    });
    expect(findMany).not.toHaveBeenCalled();
  });

  it("blocks new dated batch when opposing MTO offering is non-terminal", async () => {
    const findMany = vi.fn().mockResolvedValue([
      { mode: "made_to_order", sourceOfferingBatchId: null },
    ]);
    const tx = { batch: { findMany } };
    await expect(
      assertFoodFulfillmentListingAllowed(tx as never, {
        productId: "prod_1",
        foodFulfillmentKind: "ready_now",
        intendedMode: "batch",
        sourceOfferingBatchId: null,
      }),
    ).rejects.toMatchObject({ status: 422 });
  });

  it("allows matching ready_now batch on ready_now product", async () => {
    const findMany = vi.fn().mockResolvedValue([]);
    const tx = { batch: { findMany } };
    await expect(
      assertFoodFulfillmentListingAllowed(tx as never, {
        productId: "prod_1",
        foodFulfillmentKind: "ready_now",
        intendedMode: "batch",
        sourceOfferingBatchId: null,
      }),
    ).resolves.toBeUndefined();
  });
});
import { describe, expect, it } from "vitest";

import {
  batchModeForFoodStyle,
  defaultReadyNowQuantity,
  nextOpenPickupDateYmd,
  producerBidUiAllowed,
  resolveFoodBatchCreateStyle,
} from "./food-fulfillment-producer";

describe("food-fulfillment-producer", () => {
  it("allows bid UI only for livestock", () => {
    expect(producerBidUiAllowed("livestock")).toBe(true);
    expect(producerBidUiAllowed("food")).toBe(false);
  });

  it("maps food styles to batch modes", () => {
    expect(batchModeForFoodStyle("ready_now")).toBe("batch");
    expect(batchModeForFoodStyle("made_for_pickup")).toBe("made_to_order");
  });

  it("uses default_batch_quantity for ready-now preset", () => {
    expect(
      defaultReadyNowQuantity({
        id: "p1",
        name: "Eggs",
        grouping: "food",
        foodFulfillmentKind: "ready_now",
        defaultBatchQuantity: 12,
      }),
    ).toBe(12);
    expect(
      defaultReadyNowQuantity({
        id: "p1",
        name: "Eggs",
        grouping: "food",
        foodFulfillmentKind: "ready_now",
        defaultBatchQuantity: null,
      }),
    ).toBe(3);
  });

  it("finds next open pickup day at location", () => {
    const now = new Date("2026-11-20T18:00:00.000Z");
    const date = nextOpenPickupDateYmd({
      now,
      usState: "IL",
      pickupHours: [
        { day_of_week: "saturday", start_time: "09:00", end_time: "12:00" },
      ],
    });
    expect(date).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  });

  it("locks food style when product kind is set", () => {
    const product = {
      id: "p1",
      name: "Jam",
      grouping: "food" as const,
      foodFulfillmentKind: "made_for_pickup" as const,
      defaultBatchQuantity: null,
    };
    expect(resolveFoodBatchCreateStyle({ product, styleParam: "ready_now" })).toBe(
      "made_for_pickup",
    );
  });

  it("defaults legacy food to ready_now when style omitted", () => {
    const product = {
      id: "p1",
      name: "Jam",
      grouping: "food" as const,
      foodFulfillmentKind: null,
      defaultBatchQuantity: 5,
    };
    expect(resolveFoodBatchCreateStyle({ product, styleParam: null })).toBe(
      "ready_now",
    );
  });
});
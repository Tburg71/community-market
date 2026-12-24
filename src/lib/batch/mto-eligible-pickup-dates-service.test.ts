import { beforeEach, describe, expect, it, vi } from "vitest";

import { BatchMode, BatchStatus, ProductStatus } from "@prisma/client";

const batchFindUnique = vi.fn();

vi.mock("@/lib/db", () => ({
  prisma: {
    batch: { findUnique: (...args: unknown[]) => batchFindUnique(...args) },
  },
}));

import { loadMtoEligiblePickupDatesByOfferingId } from "./mto-eligible-pickup-dates-service";

const pickupHours = [
  { day_of_week: "saturday" as const, start_time: "09:00", end_time: "12:00" },
];

function offeringFixture(leadTimeDays: number | null) {
  const now = new Date();
  return {
    id: "offering_1",
    productId: "prod_1",
    creationEventId: "evt_1",
    pickupLocationId: "loc_1",
    mode: BatchMode.made_to_order,
    productionQuantity: null,
    availableQuantity: null,
    leadTimeDays,
    maxUnitsPerPickupDay: 5,
    maxPickupDaysAhead: 14,
    sourceOfferingBatchId: null,
    openAt: new Date(now.getTime() - 3_600_000),
    closeAt: new Date(now.getTime() + 30 * 86_400_000),
    readyAt: now,
    effectivePickupWindow: null,
    paused: false,
    archivedAt: null,
    status: BatchStatus.open,
    product: { status: ProductStatus.active },
    pickupLocation: {
      state: "IL",
      pickupHours,
    },
  };
}

describe("loadMtoEligiblePickupDatesByOfferingId — assertMtoOffering", () => {
  beforeEach(() => {
    batchFindUnique.mockReset();
  });

  it("returns not_found when offering batch has null leadTimeDays (roving regression)", async () => {
    batchFindUnique.mockResolvedValue(offeringFixture(null));

    const result = await loadMtoEligiblePickupDatesByOfferingId("offering_1", 1);

    expect(result).toEqual({ kind: "not_found" });
  });
});
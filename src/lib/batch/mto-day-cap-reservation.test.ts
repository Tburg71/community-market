import { describe, expect, it } from "vitest";

/**
 * Mirrors the clamp applied when decrementing MtoOfferingDayCap / MtoCapacityGroupDayCap
 * committed_units on order cancel (see decrementMtoDayCapCommittedUnits).
 */
function committedUnitsAfterOrderCancelRelease(
  committedUnits: number,
  releasedQuantity: number,
): number {
  return Math.max(0, committedUnits - releasedQuantity);
}

describe("decrementMtoDayCapCommittedUnits clamping", () => {
  it("reduces committed units by cancelled line quantity", () => {
    expect(committedUnitsAfterOrderCancelRelease(3, 1)).toBe(2);
  });

  it("never drops below zero when cap row is out of sync with live orders", () => {
    expect(committedUnitsAfterOrderCancelRelease(1, 2)).toBe(0);
  });
});
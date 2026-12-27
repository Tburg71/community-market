import { describe, expect, it } from "vitest";

import { shouldApplyOrderHoldExclusion } from "./mto-eligible-pickup-dates-service";

describe("shouldApplyOrderHoldExclusion", () => {
  const exclusion = {
    pickupLocalDate: "2026-06-14",
    quantity: 2,
    sourceOfferingBatchId: "offering_a",
    creationEventId: "evt_1",
  };

  it("applies on the same offering batch", () => {
    expect(
      shouldApplyOrderHoldExclusion(
        exclusion,
        { id: "offering_a", creationEventId: "evt_1" },
        false,
      ),
    ).toBe(true);
  });

  it("applies to a roving sibling when the group shares a day-cap pool", () => {
    expect(
      shouldApplyOrderHoldExclusion(
        exclusion,
        { id: "offering_b", creationEventId: "evt_1" },
        true,
      ),
    ).toBe(true);
  });

  it("does not apply across unrelated offerings", () => {
    expect(
      shouldApplyOrderHoldExclusion(
        exclusion,
        { id: "offering_z", creationEventId: "evt_9" },
        false,
      ),
    ).toBe(false);
  });
});
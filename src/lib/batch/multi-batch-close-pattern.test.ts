import { describe, expect, it } from "vitest";

import {
  closePatternAfterCapacitySharingToggle,
  DEFAULT_MTO_MULTI_LISTING_CLOSE,
} from "./multi-batch-close-pattern";

describe("closePatternAfterCapacitySharingToggle", () => {
  it("maps pickup-derived close to MTO listing pattern when enabling roving", () => {
    expect(
      closePatternAfterCapacitySharingToggle(
        true,
        "made_to_order",
        "24h_before",
      ),
    ).toBe(DEFAULT_MTO_MULTI_LISTING_CLOSE);
    expect(
      closePatternAfterCapacitySharingToggle(
        true,
        "made_to_order",
        "12h_before",
      ),
    ).toBe(DEFAULT_MTO_MULTI_LISTING_CLOSE);
  });

  it("keeps existing MTO listing pattern when enabling roving", () => {
    expect(
      closePatternAfterCapacitySharingToggle(
        true,
        "made_to_order",
        "30d_after_open",
      ),
    ).toBe("30d_after_open");
  });

  it("does not change close pattern for batch mode", () => {
    expect(
      closePatternAfterCapacitySharingToggle(true, "batch", "24h_before"),
    ).toBe("24h_before");
  });

  it("normalizes pickup-derived close when disabling roving while MTO", () => {
    expect(
      closePatternAfterCapacitySharingToggle(
        false,
        "made_to_order",
        "12h_before",
      ),
    ).toBe(DEFAULT_MTO_MULTI_LISTING_CLOSE);
  });
});
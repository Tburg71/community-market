import { describe, expect, it } from "vitest";

import {
  isCase3AnchorBatch,
  isCase3MaterializedHandoffBatch,
} from "./case3-pool";

describe("case3-pool helpers", () => {
  it("identifies anchor vs materialized handoff rows", () => {
    const anchor = {
      mode: "batch" as const,
      sourceOfferingBatchId: null,
      effectivePickupWindow: null,
    };
    const materialized = {
      mode: "batch" as const,
      sourceOfferingBatchId: null,
      effectivePickupWindow: {
        start_ts: "2027-06-04T14:00:00.000Z",
        end_ts: "2027-06-04T17:00:00.000Z",
      },
    };

    expect(isCase3AnchorBatch(anchor, true)).toBe(true);
    expect(isCase3MaterializedHandoffBatch(materialized, true)).toBe(true);
    expect(isCase3AnchorBatch(materialized, true)).toBe(false);
    expect(isCase3AnchorBatch(anchor, false)).toBe(false);
  });
});
import type { BatchStatus } from "@prisma/client";
import { describe, expect, it } from "vitest";

import { isActiveBatchStatus } from "@/lib/pickup-location/active-batches";

describe("isActiveBatchStatus", () => {
  it("treats in-flight batch statuses as active", () => {
    const active: BatchStatus[] = ["scheduled", "open", "closed", "ready"];
    for (const status of active) {
      expect(isActiveBatchStatus(status)).toBe(true);
    }
  });

  it("does not treat terminal batch statuses as active", () => {
    expect(isActiveBatchStatus("picked_up")).toBe(false);
    expect(isActiveBatchStatus("cancelled")).toBe(false);
  });
});
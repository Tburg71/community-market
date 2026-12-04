import { describe, expect, it } from "vitest";

import {
  cancelBatchErrorForStatus,
  closeBatchEarlyErrorForStatus,
  isBatchCloseDue,
  isBatchOpenDue,
  markBatchReadyErrorForStatus,
} from "./transitions";

describe("batch lifecycle transitions", () => {
  it("treats open_ts as authority at exact boundary (UC-S-01)", () => {
    const openAt = new Date("2026-06-15T14:00:00.000Z");
    expect(isBatchOpenDue(openAt, new Date("2026-06-15T14:00:00.000Z"))).toBe(
      true,
    );
    expect(
      isBatchOpenDue(openAt, new Date("2026-06-15T13:59:59.999Z")),
    ).toBe(false);
  });

  it("treats close_ts as authority at exact boundary (UC-S-02)", () => {
    const closeAt = new Date("2026-06-16T14:00:00.000Z");
    expect(isBatchCloseDue(closeAt, new Date("2026-06-16T14:00:00.000Z"))).toBe(
      true,
    );
  });

  it("rejects mark ready on cancelled batches (UC-SC-115)", () => {
    expect(markBatchReadyErrorForStatus("cancelled")).toMatch(/cancelled/i);
  });

  it("allows mark ready from open or closed", () => {
    expect(markBatchReadyErrorForStatus("open")).toBeNull();
    expect(markBatchReadyErrorForStatus("closed")).toBeNull();
  });

  it("rejects cancel and close-early on terminal batches (UC-SC-20)", () => {
    expect(cancelBatchErrorForStatus("picked_up")).toMatch(/cannot be cancelled/i);
    const now = new Date("2026-06-01T12:00:00.000Z");
    const closeAt = new Date("2026-06-02T12:00:00.000Z");
    expect(closeBatchEarlyErrorForStatus("cancelled", closeAt, now)).toMatch(
      /closed/i,
    );
  });
});
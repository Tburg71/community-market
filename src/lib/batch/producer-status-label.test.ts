import { describe, expect, it } from "vitest";

import {
  isBatchPauseVisible,
  producerBatchStatusLine,
  sortProductBatchListRows,
} from "./producer-status-label";

describe("producerBatchStatusLine", () => {
  it("appends Paused for non-terminal open batches", () => {
    expect(producerBatchStatusLine("open", true)).toBe("open · Paused");
    expect(producerBatchStatusLine("open", false)).toBe("open");
  });

  it("does not show paused on terminal batches", () => {
    expect(producerBatchStatusLine("cancelled", true)).toBe("cancelled");
    expect(isBatchPauseVisible("cancelled", true)).toBe(false);
  });

  it("sorts paused batches before others", () => {
    const rows = sortProductBatchListRows([
      {
        id: "b1",
        status: "open",
        paused: false,
        openAt: new Date("2026-01-01"),
      },
      {
        id: "b2",
        status: "open",
        paused: true,
        openAt: new Date("2026-01-03"),
      },
      {
        id: "b3",
        status: "open",
        paused: true,
        openAt: new Date("2026-01-02"),
      },
    ]);
    expect(rows.map((r) => r.id)).toEqual(["b3", "b2", "b1"]);
  });
});
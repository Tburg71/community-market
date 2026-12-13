import { describe, expect, it } from "vitest";

import {
  PRODUCER_PRODUCT_BATCH_LIST_INITIAL_VISIBLE,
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

  it("returns all rows when no limit is passed", () => {
    const input = Array.from({ length: 25 }, (_, index) => ({
      id: `b${index}`,
      status: "open",
      paused: false,
      openAt: new Date(`2026-01-${String(index + 1).padStart(2, "0")}`),
    }));
    expect(sortProductBatchListRows(input)).toHaveLength(25);
  });

  it("slices when an explicit limit is passed", () => {
    const input = Array.from({ length: 25 }, (_, index) => ({
      id: `b${index}`,
      status: "open",
      paused: false,
      openAt: new Date(`2026-01-${String(index + 1).padStart(2, "0")}`),
    }));
    expect(
      sortProductBatchListRows(
        input,
        PRODUCER_PRODUCT_BATCH_LIST_INITIAL_VISIBLE,
      ),
    ).toHaveLength(PRODUCER_PRODUCT_BATCH_LIST_INITIAL_VISIBLE);
  });
});
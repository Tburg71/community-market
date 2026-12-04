import { describe, expect, it } from "vitest";

import {
  isBatchPauseVisible,
  producerBatchStatusLine,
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
});
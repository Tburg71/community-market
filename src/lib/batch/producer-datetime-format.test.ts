import { describe, expect, it } from "vitest";

import { formatProducerBatchWhen } from "./producer-datetime-format";

describe("formatProducerBatchWhen", () => {
  it("formats an instant in the producer pickup state timezone", () => {
    const instant = new Date("2026-06-15T14:00:00.000Z");
    const label = formatProducerBatchWhen(instant, "IL");
    expect(label).toMatch(/Mon/);
    expect(label).toMatch(/Jun/);
    expect(label).toMatch(/15/);
  });
});
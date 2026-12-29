import { describe, expect, it } from "vitest";

import { computeEffectiveTier } from "@/lib/producer/plan-display";

describe("computeEffectiveTier", () => {
  const now = new Date("2026-06-15T12:00:00.000Z");

  it("returns free when tier is free", () => {
    expect(computeEffectiveTier("free", new Date("2030-01-01"), now)).toBe(
      "free",
    );
  });

  it("returns free when paid tier has no paid-through", () => {
    expect(computeEffectiveTier("paid", null, now)).toBe("free");
  });

  it("returns free when paid-through is in the past", () => {
    expect(
      computeEffectiveTier("paid", new Date("2026-01-01T00:00:00.000Z"), now),
    ).toBe("free");
  });

  it("returns paid when paid-through is in the future", () => {
    expect(
      computeEffectiveTier("paid", new Date("2026-12-01T00:00:00.000Z"), now),
    ).toBe("paid");
  });
});
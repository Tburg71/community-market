import { describe, expect, it } from "vitest";

import { startOfUtcDay } from "@/lib/feedback/vote-rate-limit";

describe("startOfUtcDay", () => {
  it("returns midnight UTC for the given instant", () => {
    const now = new Date("2026-06-15T18:00:00.000Z");
    expect(startOfUtcDay(now).toISOString()).toBe("2026-06-15T00:00:00.000Z");
  });
});
import { describe, expect, it } from "vitest";

import { computeTransparencyMetrics } from "./transparency";

const NOW = new Date("2026-12-10T12:00:00.000Z");

describe("computeTransparencyMetrics", () => {
  it("computes approval rate and median decision time for last 90 days", () => {
    const metrics = computeTransparencyMetrics(
      [
        {
          status: "approved",
          createdAt: new Date("2026-12-01T10:00:00.000Z"),
          decidedAt: new Date("2026-12-01T18:00:00.000Z"),
        },
        {
          status: "denied",
          createdAt: new Date("2026-12-05T10:00:00.000Z"),
          decidedAt: new Date("2026-12-06T10:00:00.000Z"),
        },
        {
          status: "pending",
          createdAt: new Date("2026-12-09T10:00:00.000Z"),
          decidedAt: null,
        },
        {
          status: "approved",
          createdAt: new Date("2026-01-01T10:00:00.000Z"),
          decidedAt: new Date("2026-02-01T10:00:00.000Z"),
        },
      ],
      NOW,
    );

    expect(metrics.applicationCount).toBe(3);
    expect(metrics.approvedCount).toBe(1);
    expect(metrics.deniedCount).toBe(1);
    expect(metrics.approvalRatePercent).toBe(50);
    expect(metrics.medianTimeToDecisionHours).toBe(16);
    expect(metrics.pendingCount).toBe(1);
  });

  it("returns null approval rate when no decisions in window", () => {
    const metrics = computeTransparencyMetrics(
      [
        {
          status: "pending",
          createdAt: new Date("2026-12-09T10:00:00.000Z"),
          decidedAt: null,
        },
      ],
      NOW,
    );

    expect(metrics.approvalRatePercent).toBeNull();
    expect(metrics.medianTimeToDecisionHours).toBeNull();
  });
});
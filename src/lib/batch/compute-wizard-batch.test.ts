import { describe, expect, it } from "vitest";

import { computeWizardBatchSchedule } from "./compute-wizard-batch";

describe("computeWizardBatchSchedule", () => {
  it("derives close before pickup in producer timezone", () => {
    const now = new Date("2026-11-20T18:00:00.000Z");
    const schedule = computeWizardBatchSchedule({
      pickupDate: "2026-11-28",
      pickupHours: [
        { day_of_week: "saturday", start_time: "09:00", end_time: "12:00" },
      ],
      usState: "IL",
      closePattern: "24h_before",
      now,
    });

    const pickupStart = new Date(schedule.effectivePickupWindow.start_ts);
    expect(schedule.closeAt.getTime()).toBeLessThan(schedule.readyAt.getTime());
    expect(schedule.readyAt.getTime()).toBeLessThan(pickupStart.getTime());
    expect(schedule.openAt.getTime()).toBeGreaterThan(now.getTime());
    expect(schedule.status).toBe("scheduled");
    expect(schedule.effectivePickupWindow.start_ts).toMatch(/T/);
  });
});
import { describe, expect, it } from "vitest";

import { computeMtoSliceSchedule } from "./mto-slice-schedule";

const pickupHours = [
  { day_of_week: "saturday" as const, start_time: "09:00", end_time: "12:00" },
];

describe("computeMtoSliceSchedule", () => {
  it("caps slice close at offering listing close", () => {
    const now = new Date("2026-06-01T12:00:00.000Z");
    const offeringCloseAt = new Date("2026-06-10T12:00:00.000Z");
    const schedule = computeMtoSliceSchedule({
      pickupLocalDate: "2026-06-20",
      pickupHours,
      usState: "IL",
      offeringCloseAt,
      now,
    });
    expect(schedule.closeAt.getTime()).toBeLessThanOrEqual(
      offeringCloseAt.getTime(),
    );
    expect(schedule.effectivePickupWindow.start_ts).toBeDefined();
  });
});
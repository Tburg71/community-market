import { describe, expect, it } from "vitest";

import { computeBatchSchedule, zonedDateTimeToUtc } from "./batch-schedule";
import { isBatchOpenDue } from "./transitions";

const pickupHours = [
  { day_of_week: "sunday" as const, start_time: "10:00", end_time: "12:00" },
];

describe("batch open boundary in producer timezone", () => {
  it("opens when wall-clock open time is reached (Illinois)", () => {
    const openAt = zonedDateTimeToUtc(2026, 6, 15, 8, 0, "America/Chicago");
    const justBefore = new Date(openAt.getTime() - 1);
    const atOpen = new Date(openAt.getTime());

    expect(isBatchOpenDue(openAt, justBefore)).toBe(false);
    expect(isBatchOpenDue(openAt, atOpen)).toBe(true);
  });

  it("opens on fall DST transition day at scheduled local time (Chicago)", () => {
    const openAt = zonedDateTimeToUtc(2026, 11, 1, 8, 0, "America/Chicago");
    const justBefore = new Date(openAt.getTime() - 1);

    expect(isBatchOpenDue(openAt, justBefore)).toBe(false);
    expect(isBatchOpenDue(openAt, openAt)).toBe(true);
  });

  it("derives pickup window on spring-forward Sunday (Chicago DST)", () => {
    const now = new Date("2026-03-01T18:00:00.000Z");
    const schedule = computeBatchSchedule({
      pickupDate: "2026-03-08",
      pickupHours,
      usState: "IL",
      closePattern: "24h_before",
      now,
    });

    expect(new Date(schedule.effectivePickupWindow.start_ts).getTime()).toBeGreaterThan(
      now.getTime(),
    );
    expect(schedule.closeAt.getTime()).toBeLessThan(
      new Date(schedule.effectivePickupWindow.start_ts).getTime(),
    );
  });
});
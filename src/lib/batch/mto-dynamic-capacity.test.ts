import { describe, expect, it } from "vitest";

import { zonedDateTimeToUtc } from "./batch-schedule";
import {
  computeMtoDynamicSchedulableCapacity,
  resolveMtoCapacityDateBounds,
} from "./mto-dynamic-capacity";

const sundayOnlyHours = [
  { day_of_week: "sunday" as const, start_time: "10:00", end_time: "12:00" },
];

describe("computeMtoDynamicSchedulableCapacity", () => {
  const listingOpenAt = zonedDateTimeToUtc(2026, 6, 1, 9, 0, "America/Chicago");
  const listingCloseAt = zonedDateTimeToUtc(2026, 6, 30, 23, 59, "America/Chicago");

  it("stays open when only one pickup day is at daily cap (regression CMC-164)", () => {
    const now = zonedDateTimeToUtc(2026, 6, 10, 12, 0, "America/Chicago");
    const firstSunday = "2026-06-14";
    const committed = new Map<string, number>([[firstSunday, 2]]);

    const capacity = computeMtoDynamicSchedulableCapacity({
      now,
      leadTimeDays: 0,
      maxPickupDaysAhead: 30,
      maxUnitsPerPickupDay: 2,
      pickupHours: sundayOnlyHours,
      usState: "IL",
      listingOpenAt,
      listingCloseAt,
      committedUnitsByDate: committed,
    });

    expect(capacity.hasCapacityForQuantity(1)).toBe(true);
    expect(capacity.hasCapacityForQuantity(2)).toBe(true);
    expect(capacity.totalRemaining).toBeGreaterThan(0);

    const firstDayOnly = computeMtoDynamicSchedulableCapacity({
      now,
      leadTimeDays: 0,
      maxPickupDaysAhead: 6,
      maxUnitsPerPickupDay: 2,
      pickupHours: sundayOnlyHours,
      usState: "IL",
      listingOpenAt,
      listingCloseAt,
      committedUnitsByDate: new Map([[firstSunday, 2]]),
    });
    expect(firstDayOnly.hasCapacityForQuantity(1)).toBe(false);
    expect(firstDayOnly.totalRemaining).toBe(0);

    const withSecondSunday = computeMtoDynamicSchedulableCapacity({
      now,
      leadTimeDays: 0,
      maxPickupDaysAhead: 14,
      maxUnitsPerPickupDay: 2,
      pickupHours: sundayOnlyHours,
      usState: "IL",
      listingOpenAt,
      listingCloseAt,
      committedUnitsByDate: committed,
    });
    expect(withSecondSunday.hasCapacityForQuantity(1)).toBe(true);
  });

  it("reduces schedulable total as eligible pickup days leave the window", () => {
    const committed = new Map<string, number>();
    const earlyNow = zonedDateTimeToUtc(2026, 6, 1, 12, 0, "America/Chicago");
    const lateNow = zonedDateTimeToUtc(2026, 6, 28, 12, 0, "America/Chicago");

    const early = computeMtoDynamicSchedulableCapacity({
      now: earlyNow,
      leadTimeDays: 0,
      maxPickupDaysAhead: 60,
      maxUnitsPerPickupDay: 2,
      pickupHours: sundayOnlyHours,
      usState: "IL",
      listingOpenAt,
      listingCloseAt,
      committedUnitsByDate: committed,
    });
    const late = computeMtoDynamicSchedulableCapacity({
      now: lateNow,
      leadTimeDays: 0,
      maxPickupDaysAhead: 60,
      maxUnitsPerPickupDay: 2,
      pickupHours: sundayOnlyHours,
      usState: "IL",
      listingOpenAt,
      listingCloseAt,
      committedUnitsByDate: committed,
    });

    expect(early.totalRemaining).not.toBeNull();
    expect(late.totalRemaining).not.toBeNull();
    expect(late.totalRemaining!).toBeLessThan(early.totalRemaining!);
  });

  it("respects listing close when bounding capacity dates", () => {
    const now = zonedDateTimeToUtc(2026, 6, 1, 12, 0, "America/Chicago");
    const bounds = resolveMtoCapacityDateBounds({
      now,
      leadTimeDays: 0,
      maxPickupDaysAhead: 90,
      usState: "IL",
      listingOpenAt,
      listingCloseAt,
    });
    expect(bounds.endDate).toBe("2026-06-30");
  });
});
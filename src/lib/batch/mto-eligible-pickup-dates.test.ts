import { describe, expect, it } from "vitest";

import {
  committedUnitsExcludingOrderHold,
} from "./mto-day-cap";
import {
  computeMtoEligiblePickupDates,
  computeMtoEarliestPickupDate,
  mtoLeadTimeCalendarDaysSmoke,
  MTO_DISABLED_DAY_CAP_FULL,
  MTO_DISABLED_NOT_PICKUP_DAY,
  resolveMaxPickupDaysAhead,
  resolveMtoPickupDateAfterEligibleReload,
} from "./mto-eligible-pickup-dates";
import { zonedDateTimeToUtc } from "./batch-schedule";

const sundayOnlyHours = [
  { day_of_week: "sunday" as const, start_time: "10:00", end_time: "12:00" },
];

const wednesdayOnlyHours = [
  { day_of_week: "wednesday" as const, start_time: "10:00", end_time: "12:00" },
];

describe("resolveMaxPickupDaysAhead", () => {
  it("uses offering override when set", () => {
    expect(resolveMaxPickupDaysAhead(14, 60)).toBe(14);
  });

  it("falls back to SystemConfig default", () => {
    expect(resolveMaxPickupDaysAhead(null, 60)).toBe(60);
  });
});

describe("computeMtoEarliestPickupDate / lead time calendar days", () => {
  it("adds lead_time_days in producer TZ (Chicago)", () => {
    const now = zonedDateTimeToUtc(2026, 3, 10, 23, 30, "America/Chicago");
    const earliest = computeMtoEarliestPickupDate(now, 3, "America/Chicago");
    expect(earliest).toBe("2026-03-13");
    const smoke = mtoLeadTimeCalendarDaysSmoke(now, 3, "IL");
    expect(smoke.daySpan).toBe(3);
  });

  it("uses producer local calendar day across UTC midnight (Chicago evening)", () => {
    const now = new Date("2026-06-15T04:30:00.000Z");
    const earliest = computeMtoEarliestPickupDate(now, 1, "America/Chicago");
    expect(earliest).toBe("2026-06-15");
  });

  it("covers spring-forward week with calendar-day lead (Chicago)", () => {
    const now = zonedDateTimeToUtc(2026, 3, 5, 10, 0, "America/Chicago");
    const earliest = computeMtoEarliestPickupDate(now, 5, "America/Chicago");
    expect(earliest).toBe("2026-03-10");
    expect(mtoLeadTimeCalendarDaysSmoke(now, 5, "IL").daySpan).toBe(5);
  });

  it("covers fall-back week with calendar-day lead (Chicago)", () => {
    const now = zonedDateTimeToUtc(2026, 10, 30, 10, 0, "America/Chicago");
    const earliest = computeMtoEarliestPickupDate(now, 2, "America/Chicago");
    expect(earliest).toBe("2026-11-01");
  });
});

describe("computeMtoEligiblePickupDates", () => {
  const baseNow = zonedDateTimeToUtc(2026, 6, 10, 12, 0, "America/Chicago");

  it("skips cap-full pickup days for default date", () => {
    const firstSunday = "2026-06-14";
    const committed = new Map<string, number>([[firstSunday, 5]]);

    const result = computeMtoEligiblePickupDates({
      now: baseNow,
      leadTimeDays: 0,
      maxPickupDaysAhead: 14,
      maxUnitsPerPickupDay: 5,
      availableQuantity: null,
      pickupHours: sundayOnlyHours,
      usState: "IL",
      quantity: 1,
      committedUnitsByDate: committed,
    });

    expect(result.disabledReasons[firstSunday]).toBe(MTO_DISABLED_DAY_CAP_FULL);
    expect(result.defaultDate).not.toBe(firstSunday);
    expect(result.defaultDate).toBe(result.eligibleDates[0]?.date ?? null);
    expect(result.eligibleDates.every((e) => e.remainingUnits == null || e.remainingUnits >= 1)).toBe(
      true,
    );
  });

  it("keeps a cap-full day eligible when the editing member order hold is excluded (qty 2 → 1)", () => {
    const pickupDay = "2026-06-14";
    const committed = new Map<string, number>([[pickupDay, 2]]);
    const netCommitted = committedUnitsExcludingOrderHold(committed, {
      pickupLocalDate: pickupDay,
      quantity: 2,
    });

    const result = computeMtoEligiblePickupDates({
      now: baseNow,
      leadTimeDays: 0,
      maxPickupDaysAhead: 14,
      maxUnitsPerPickupDay: 2,
      availableQuantity: null,
      pickupHours: sundayOnlyHours,
      usState: "IL",
      quantity: 1,
      committedUnitsByDate: netCommitted,
    });

    expect(result.disabledReasons[pickupDay]).toBeUndefined();
    expect(result.eligibleDates.some((e) => e.date === pickupDay)).toBe(true);
    expect(
      resolveMtoPickupDateAfterEligibleReload({
        eligibleDates: result.eligibleDates,
        defaultDate: result.defaultDate,
        previousSelection: pickupDay,
      }),
    ).toEqual({ date: pickupDay, bumpedFromPrevious: false });
  });

  it("returns only pickup-hour weekdays within horizon", () => {
    const result = computeMtoEligiblePickupDates({
      now: baseNow,
      leadTimeDays: 0,
      maxPickupDaysAhead: 6,
      maxUnitsPerPickupDay: null,
      availableQuantity: null,
      pickupHours: wednesdayOnlyHours,
      usState: "IL",
      quantity: 1,
      committedUnitsByDate: new Map(),
    });

    expect(result.eligibleDates).toEqual([{ date: "2026-06-10", remainingUnits: null }]);
    expect(
      Object.values(result.disabledReasons).filter(
        (r) => r === MTO_DISABLED_NOT_PICKUP_DAY,
      ).length,
    ).toBeGreaterThan(0);
    expect(result.horizonEndDate).toBe(
      // earliest + 6 calendar days
      "2026-06-16",
    );
  });

  it("respects offering horizon override via maxPickupDaysAhead input", () => {
    const shortHorizon = computeMtoEligiblePickupDates({
      now: baseNow,
      leadTimeDays: 0,
      maxPickupDaysAhead: 3,
      maxUnitsPerPickupDay: null,
      availableQuantity: null,
      pickupHours: sundayOnlyHours,
      usState: "IL",
      quantity: 1,
      committedUnitsByDate: new Map(),
    });
    const longHorizon = computeMtoEligiblePickupDates({
      now: baseNow,
      leadTimeDays: 0,
      maxPickupDaysAhead: 10,
      maxUnitsPerPickupDay: null,
      availableQuantity: null,
      pickupHours: sundayOnlyHours,
      usState: "IL",
      quantity: 1,
      committedUnitsByDate: new Map(),
    });

    expect(shortHorizon.eligibleDates.length).toBeLessThan(
      longHorizon.eligibleDates.length,
    );
    expect(shortHorizon.horizonEndDate).toBe("2026-06-13");
  });

  it("includes remainingUnits per eligible day when day cap is set", () => {
    const secondSunday = "2026-06-21";
    const committed = new Map<string, number>([[secondSunday, 2]]);

    const result = computeMtoEligiblePickupDates({
      now: baseNow,
      leadTimeDays: 0,
      maxPickupDaysAhead: 14,
      maxUnitsPerPickupDay: 5,
      availableQuantity: null,
      pickupHours: sundayOnlyHours,
      usState: "IL",
      quantity: 1,
      committedUnitsByDate: committed,
    });

    const entry = result.eligibleDates.find((e) => e.date === secondSunday);
    expect(entry?.remainingUnits).toBe(3);
  });
});

describe("resolveMtoPickupDateAfterEligibleReload", () => {
  const eligibleDates = [
    { date: "2026-06-14", remainingUnits: 10 },
    { date: "2026-06-21", remainingUnits: 5 },
    { date: "2026-06-28", remainingUnits: 8 },
  ];

  it("uses default when there is no prior selection", () => {
    expect(
      resolveMtoPickupDateAfterEligibleReload({
        eligibleDates,
        defaultDate: "2026-06-14",
        previousSelection: null,
      }),
    ).toEqual({ date: "2026-06-14", bumpedFromPrevious: false });
  });

  it("keeps the user's date when it remains eligible", () => {
    expect(
      resolveMtoPickupDateAfterEligibleReload({
        eligibleDates,
        defaultDate: "2026-06-14",
        previousSelection: "2026-06-28",
      }),
    ).toEqual({ date: "2026-06-28", bumpedFromPrevious: false });
  });

  it("bumps to the next eligible date after the prior selection when capacity fails", () => {
    const withoutMiddle = [
      { date: "2026-06-14", remainingUnits: 10 },
      { date: "2026-06-28", remainingUnits: 8 },
    ];
    expect(
      resolveMtoPickupDateAfterEligibleReload({
        eligibleDates: withoutMiddle,
        defaultDate: "2026-06-14",
        previousSelection: "2026-06-21",
      }),
    ).toEqual({ date: "2026-06-28", bumpedFromPrevious: true });
  });

  it("falls back to the earliest eligible date when nothing remains after the prior selection", () => {
    const onlyEarlier = [
      { date: "2026-06-14", remainingUnits: 10 },
      { date: "2026-06-21", remainingUnits: 5 },
    ];
    expect(
      resolveMtoPickupDateAfterEligibleReload({
        eligibleDates: onlyEarlier,
        defaultDate: "2026-06-14",
        previousSelection: "2026-06-28",
      }),
    ).toEqual({ date: "2026-06-14", bumpedFromPrevious: true });
  });
});
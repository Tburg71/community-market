import { describe, expect, it } from "vitest";

import { zonedDateTimeToUtc } from "./batch-schedule";
import {
  computeMtoAutoListingCapacity,
  deriveMtoOfferingCapacityView,
  shouldReserveMtoOfferingLifetimeStock,
  usesMtoAutoListingCapacity,
} from "./mto-dynamic-listing-capacity";

const sundayOnlyHours = [
  { day_of_week: "sunday" as const, start_time: "10:00", end_time: "12:00" },
];

describe("usesMtoAutoListingCapacity", () => {
  it("is true when only per-day cap is set", () => {
    expect(
      usesMtoAutoListingCapacity({
        maxUnitsPerPickupDay: 2,
        productionQuantity: null,
        availableQuantity: null,
      }),
    ).toBe(true);
  });

  it("is false when lifetime safety cap is set", () => {
    expect(
      usesMtoAutoListingCapacity({
        maxUnitsPerPickupDay: 2,
        productionQuantity: 50,
        availableQuantity: 48,
      }),
    ).toBe(false);
  });
});

describe("computeMtoAutoListingCapacity", () => {
  const now = zonedDateTimeToUtc(2026, 6, 10, 12, 0, "America/Chicago");
  const listingCloseAt = zonedDateTimeToUtc(2026, 6, 30, 23, 59, "America/Chicago");

  it("sums per-day remaining across eligible pickup days in listing window", () => {
    const firstSunday = "2026-06-14";
    const secondSunday = "2026-06-21";
    const committed = new Map<string, number>([[firstSunday, 2]]);

    const total = computeMtoAutoListingCapacity({
      now,
      leadTimeDays: 0,
      maxPickupDaysAhead: 30,
      maxUnitsPerPickupDay: 2,
      pickupHours: sundayOnlyHours,
      usState: "IL",
      committedUnitsByDate: committed,
      listingCloseAt,
    });

    // First Sunday full (0) + second Sunday (2) + third Sunday (2) before listing close
    expect(total).toBe(4);
    expect(committed.get(firstSunday)).toBe(2);
  });

  it("decreases as calendar days pass (fewer pickup days in window)", () => {
    const later = zonedDateTimeToUtc(2026, 6, 20, 12, 0, "America/Chicago");
    const earlyTotal = computeMtoAutoListingCapacity({
      now,
      leadTimeDays: 0,
      maxPickupDaysAhead: 30,
      maxUnitsPerPickupDay: 2,
      pickupHours: sundayOnlyHours,
      usState: "IL",
      committedUnitsByDate: new Map(),
      listingCloseAt,
    });
    const laterTotal = computeMtoAutoListingCapacity({
      now: later,
      leadTimeDays: 0,
      maxPickupDaysAhead: 30,
      maxUnitsPerPickupDay: 2,
      pickupHours: sundayOnlyHours,
      usState: "IL",
      committedUnitsByDate: new Map(),
      listingCloseAt,
    });
    expect(laterTotal).toBeLessThan(earlyTotal);
  });
});

describe("deriveMtoOfferingCapacityView", () => {
  it("does not mark sold out when one pickup day is full but others remain", () => {
    const view = deriveMtoOfferingCapacityView({
      offering: {
        maxUnitsPerPickupDay: 2,
        productionQuantity: null,
        availableQuantity: 0,
      },
      autoListingCapacity: 4,
      hasEligiblePickupForQuantity: true,
      acceptingOrders: true,
      orderingClosed: false,
    });
    expect(view.soldOut).toBe(false);
    expect(view.availableQuantity).toBe(4);
  });

  it("marks sold out on lifetime cap when available hits zero", () => {
    const view = deriveMtoOfferingCapacityView({
      offering: {
        maxUnitsPerPickupDay: null,
        productionQuantity: 10,
        availableQuantity: 0,
      },
      autoListingCapacity: null,
      hasEligiblePickupForQuantity: false,
      acceptingOrders: true,
      orderingClosed: false,
    });
    expect(view.soldOut).toBe(true);
  });
});

describe("shouldReserveMtoOfferingLifetimeStock", () => {
  it("skips offering row stock when using auto listing capacity", () => {
    expect(
      shouldReserveMtoOfferingLifetimeStock({
        maxUnitsPerPickupDay: 2,
        productionQuantity: null,
        availableQuantity: null,
      }),
    ).toBe(false);
  });
});
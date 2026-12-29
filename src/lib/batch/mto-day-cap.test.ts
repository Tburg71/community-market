import { describe, expect, it } from "vitest";

import {
  aggregateCommittedUnitsFromSlices,
  committedUnitsExcludingOrderHold,
  dayCapRemaining,
  effectiveCommittedUnitsForPickupDate,
  mergeCommittedUnitsByDate,
  sumOrderQuantitiesForPickupLocalDate,
} from "./mto-day-cap";

describe("committedUnitsExcludingOrderHold", () => {
  it("subtracts the editing order qty on its pickup date without going negative", () => {
    const base = new Map<string, number>([["2026-06-21", 2]]);
    const adjusted = committedUnitsExcludingOrderHold(base, {
      pickupLocalDate: "2026-06-21",
      quantity: 2,
    });
    expect(adjusted.get("2026-06-21")).toBe(0);
  });
});

describe("dayCapRemaining", () => {
  it("returns null when no per-day cap", () => {
    expect(dayCapRemaining(null, 10)).toBeNull();
  });

  it("never returns negative remaining", () => {
    expect(dayCapRemaining(5, 8)).toBe(0);
  });
});

describe("sumOrderQuantitiesForPickupLocalDate", () => {
  it("sums quantities on non-cancelled orders for the pickup local date", () => {
    const total = sumOrderQuantitiesForPickupLocalDate(
      [
        {
          effectivePickupWindow: {
            start_ts: "2026-12-22T15:00:00.000Z",
            end_ts: "2026-12-22T17:00:00.000Z",
            day_of_week: "tuesday",
          },
          orders: [
            {
              status: "ordered",
              items: [{ quantity: 1 }],
            },
          ],
        },
      ],
      "2026-12-22",
      "IL",
    );
    expect(total).toBe(1);
  });
});

describe("effectiveCommittedUnitsForPickupDate", () => {
  it("uses the higher of cap row and live order sum", () => {
    expect(effectiveCommittedUnitsForPickupDate(0, 3)).toBe(3);
    expect(effectiveCommittedUnitsForPickupDate(4, 3)).toBe(4);
  });
});

describe("mergeCommittedUnitsByDate", () => {
  it("uses max of cap row and order aggregate per date", () => {
    const merged = mergeCommittedUnitsByDate({
      usState: "IL",
      capRows: [
        {
          pickupLocalDate: new Date("2026-06-15T00:00:00.000Z"),
          committedUnits: 4,
        },
      ],
      materializedSlices: [
        {
          effectivePickupWindow: {
            start_ts: "2026-06-15T15:00:00.000Z",
            end_ts: "2026-06-15T17:00:00.000Z",
            day_of_week: "sunday",
          },
          orders: [
            {
              status: "ordered",
              items: [{ quantity: 3 }],
            },
          ],
        },
      ],
    });

    expect(merged.get("2026-06-15")).toBe(4);
  });

  it("aggregates slice orders when cap row missing", () => {
    const totals = aggregateCommittedUnitsFromSlices({
      usState: "IL",
      capRows: [],
      materializedSlices: [
        {
          effectivePickupWindow: {
            start_ts: "2026-06-15T15:00:00.000Z",
            end_ts: "2026-06-15T17:00:00.000Z",
            day_of_week: "sunday",
          },
          orders: [
            {
              status: "ordered",
              items: [{ quantity: 2 }, { quantity: 1 }],
            },
            { status: "cancelled", items: [{ quantity: 9 }] },
          ],
        },
      ],
    });

    expect(totals.get("2026-06-15")).toBe(3);
  });
});
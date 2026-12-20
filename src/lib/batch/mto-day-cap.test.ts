import { describe, expect, it } from "vitest";

import {
  aggregateCommittedUnitsFromSlices,
  dayCapRemaining,
  mergeCommittedUnitsByDate,
} from "./mto-day-cap";

describe("dayCapRemaining", () => {
  it("returns null when no per-day cap", () => {
    expect(dayCapRemaining(null, 10)).toBeNull();
  });

  it("never returns negative remaining", () => {
    expect(dayCapRemaining(5, 8)).toBe(0);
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
import { describe, expect, it } from "vitest";

import {
  mergeGroupCommittedUnitsByDate,
  sumOrderQuantitiesForPickupLocalDateAcrossGroup,
} from "./mto-capacity-group-day-cap";

describe("mergeGroupCommittedUnitsByDate", () => {
  it("uses group cap row and sums orders across locations for the same date", () => {
    const ilWindow = {
      type: "window",
      start_ts: "2026-12-29T15:00:00.000Z",
      end_ts: "2026-12-29T18:00:00.000Z",
    };

    const merged = mergeGroupCommittedUnitsByDate({
      groupCapRows: [
        {
          pickupLocalDate: new Date("2026-12-29T00:00:00.000Z"),
          committedUnits: 1,
        },
      ],
      groupSlices: [
        {
          effectivePickupWindow: ilWindow,
          pickupLocation: { state: "IL" },
          orders: [
            {
              status: "ordered",
              items: [{ quantity: 1 }],
            },
          ],
        },
        {
          effectivePickupWindow: ilWindow,
          pickupLocation: { state: "IL" },
          orders: [],
        },
      ],
    });

    expect(merged.get("2026-12-29")).toBe(1);
  });

  it("sums live orders across sibling slices for a pickup date", () => {
    const window = {
      type: "window",
      start_ts: "2026-12-29T15:00:00.000Z",
      end_ts: "2026-12-29T18:00:00.000Z",
    };
    const slices = [
      {
        effectivePickupWindow: window,
        pickupLocation: { state: "IL" },
        orders: [
          { status: "ordered", items: [{ quantity: 1 }] },
        ],
      },
      {
        effectivePickupWindow: window,
        pickupLocation: { state: "IL" },
        orders: [
          { status: "ordered", items: [{ quantity: 2 }] },
        ],
      },
    ];

    expect(
      sumOrderQuantitiesForPickupLocalDateAcrossGroup(slices, "2026-12-29"),
    ).toBe(3);
  });
});
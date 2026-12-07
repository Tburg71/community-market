import { describe, expect, it } from "vitest";

import { sortEntriesForPromotion } from "./promotion";

describe("sortEntriesForPromotion", () => {
  it("promotes targeted date matches before general FIFO (UC-S-05)", () => {
    const entries = [
      { id: "a", memberId: "m1", quantity: 1, position: 1, targetDate: null },
      {
        id: "b",
        memberId: "m2",
        quantity: 1,
        position: 2,
        targetDate: new Date("2026-11-21T00:00:00.000Z"),
      },
      { id: "c", memberId: "m3", quantity: 1, position: 3, targetDate: null },
      {
        id: "d",
        memberId: "m4",
        quantity: 1,
        position: 4,
        targetDate: new Date("2026-11-28T00:00:00.000Z"),
      },
    ];

    const ordered = sortEntriesForPromotion(entries, (entry) => entry.id === "b");

    expect(ordered.map((e) => e.id)).toEqual(["b", "a", "c"]);
  });
});
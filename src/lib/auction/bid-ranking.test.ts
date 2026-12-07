import { describe, expect, it } from "vitest";

import {
  meetsReserve,
  pickHighestActiveBid,
  pickNextActiveBidAfter,
} from "./bid-ranking";

describe("bid ranking", () => {
  const placedAt = new Date("2026-01-01T12:00:00.000Z");

  it("picks highest active bid with earliest placed as tie-break", () => {
    const winner = pickHighestActiveBid([
      {
        id: "b1",
        memberId: "m1",
        amountCents: 1500,
        placedAt: new Date("2026-01-01T13:00:00.000Z"),
        status: "active",
      },
      {
        id: "b2",
        memberId: "m2",
        amountCents: 2000,
        placedAt,
        status: "active",
      },
      {
        id: "b3",
        memberId: "m3",
        amountCents: 2000,
        placedAt: new Date("2026-01-01T14:00:00.000Z"),
        status: "active",
      },
    ]);
    expect(winner?.id).toBe("b2");
  });

  it("enforces reserve at close", () => {
    expect(meetsReserve(1999, 2000)).toBe(false);
    expect(meetsReserve(2000, 2000)).toBe(true);
    expect(meetsReserve(100, null)).toBe(true);
  });

  it("promotes next active bidder after lapse", () => {
    const next = pickNextActiveBidAfter(
      [
        {
          id: "high",
          memberId: "m1",
          amountCents: 3000,
          placedAt,
          status: "lost",
        },
        {
          id: "mid",
          memberId: "m2",
          amountCents: 2500,
          placedAt,
          status: "active",
        },
        {
          id: "low",
          memberId: "m3",
          amountCents: 2000,
          placedAt,
          status: "active",
        },
      ],
      "high",
    );
    expect(next?.id).toBe("mid");
  });
});
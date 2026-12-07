import { describe, expect, it } from "vitest";

import { validateBidAmount } from "./amount-rules";

/**
 * Simulates two bidders racing after the first raise: second bid at the
 * amount they believed was sufficient is rejected with the race message.
 */
describe("bid placement race (UC-SC-99)", () => {
  it("rejects stale bid amounts after a higher bid lands", () => {
    const incrementCents = 100;
    let currentHighCents: number | null = 1000;

    validateBidAmount({
      amountCents: 1100,
      currentHighCents,
      reserveCents: null,
      incrementCents,
    });
    currentHighCents = 1100;

    expect(() =>
      validateBidAmount({
        amountCents: 1100,
        currentHighCents,
        reserveCents: null,
        incrementCents,
      }),
    ).toThrow(/Someone placed a higher bid/);
  });
});
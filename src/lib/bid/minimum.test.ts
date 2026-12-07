import { describe, expect, it } from "vitest";

import { isBidBelowReserve, minimumBidCents } from "./minimum";

describe("minimumBidCents", () => {
  it("requires current high + increment when bids exist (UC-SC-25)", () => {
    expect(
      minimumBidCents({
        currentHighCents: 1000,
        reserveCents: 500,
        incrementCents: 100,
      }),
    ).toBe(1100);
  });

  it("requires reserve on first bid when set (UC-SC-26)", () => {
    expect(
      minimumBidCents({
        currentHighCents: null,
        reserveCents: 2000,
        incrementCents: 100,
      }),
    ).toBe(2000);
  });

  it("allows any cent amount when no reserve and no bids", () => {
    expect(
      minimumBidCents({
        currentHighCents: null,
        reserveCents: null,
        incrementCents: 100,
      }),
    ).toBe(1);
  });
});

describe("isBidBelowReserve", () => {
  it("flags first bid below reserve only", () => {
    expect(
      isBidBelowReserve({
        amountCents: 1500,
        currentHighCents: null,
        reserveCents: 2000,
      }),
    ).toBe(true);
    expect(
      isBidBelowReserve({
        amountCents: 1500,
        currentHighCents: 1000,
        reserveCents: 2000,
      }),
    ).toBe(false);
  });
});
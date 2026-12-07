import { describe, expect, it } from "vitest";

import { validateBidAmount } from "./amount-rules";
describe("validateBidAmount", () => {
  const incrementCents = 100;

  it("accepts bid at current high + increment (UC-B-06)", () => {
    expect(() =>
      validateBidAmount({
        amountCents: 1100,
        currentHighCents: 1000,
        reserveCents: null,
        incrementCents,
      }),
    ).not.toThrow();
  });

  it("rejects below minimum increment (UC-SC-25)", () => {
    expect(() =>
      validateBidAmount({
        amountCents: 1050,
        currentHighCents: 1000,
        reserveCents: null,
        incrementCents,
      }),
    ).toThrowError(/Bids must be at least \$11\.00\. Current high is \$10\.00\./);
  });

  it("rejects first bid below reserve (UC-SC-26)", () => {
    expect(() =>
      validateBidAmount({
        amountCents: 1500,
        currentHighCents: null,
        reserveCents: 2000,
        incrementCents,
      }),
    ).toThrowError(
      expect.objectContaining({
        status: 409,
        message: expect.stringContaining("reserve"),
      }),
    );
  });

  it("uses race message when amount does not beat current high (UC-B-07 A1, UC-SC-99)", () => {
    expect(() =>
      validateBidAmount({
        amountCents: 1000,
        currentHighCents: 1000,
        reserveCents: null,
        incrementCents,
      }),
    ).toThrowError(
      expect.objectContaining({
        status: 409,
        message:
          "Someone placed a higher bid. Current high is $10.00. Try again.",
      }),
    );
  });
});
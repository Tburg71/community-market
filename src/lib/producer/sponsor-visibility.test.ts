import { describe, expect, it } from "vitest";

import { isProducerSponsorVisible } from "./sponsor-visibility";

const now = new Date("2026-06-15T12:00:00.000Z");
const future = new Date("2026-07-01T00:00:00.000Z");
const past = new Date("2026-05-01T00:00:00.000Z");

describe("isProducerSponsorVisible", () => {
  it("returns false when plan is missing", () => {
    expect(isProducerSponsorVisible(null, now)).toBe(false);
    expect(isProducerSponsorVisible(undefined, now)).toBe(false);
  });

  it("returns true when sponsor_through is in the future", () => {
    expect(
      isProducerSponsorVisible(
        { tier: "free", paidThrough: null, sponsorThrough: future },
        now,
      ),
    ).toBe(true);
  });

  it("returns true when paid tier is effective", () => {
    expect(
      isProducerSponsorVisible(
        { tier: "paid", paidThrough: future, sponsorThrough: null },
        now,
      ),
    ).toBe(true);
  });

  it("returns false when sponsor and paid periods are expired", () => {
    expect(
      isProducerSponsorVisible(
        { tier: "paid", paidThrough: past, sponsorThrough: past },
        now,
      ),
    ).toBe(false);
  });

  it("returns false for paid tier without paid_through date", () => {
    expect(
      isProducerSponsorVisible(
        { tier: "paid", paidThrough: null, sponsorThrough: null },
        now,
      ),
    ).toBe(false);
  });
});
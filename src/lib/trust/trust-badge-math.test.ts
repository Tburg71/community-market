import { describe, expect, it } from "vitest";

import {
  computeTrustBadgeTier,
  trustRatingBadgeWeight,
} from "./trust-badge-math";

const thresholds = {
  establishedMinWeighted: 3,
  trustedMinWeighted: 10,
  establishedMinAverageTenths: 40,
  trustedMinAverageTenths: 45,
};

describe("trustRatingBadgeWeight", () => {
  it("uses 1.0 when both parties rated (UC-S-18 mutual)", () => {
    const rows = [
      {
        raterId: "buyer",
        rateeId: "producer",
        score: 5,
        voidedAt: null,
      },
      {
        raterId: "producer",
        rateeId: "buyer",
        score: 4,
        voidedAt: null,
      },
    ];
    expect(
      trustRatingBadgeWeight(rows[0]!, rows, false),
    ).toBe(1);
  });

  it("uses 0.5 for one-sided rating after window close", () => {
    const rows = [
      {
        raterId: "buyer",
        rateeId: "producer",
        score: 5,
        voidedAt: null,
      },
    ];
    expect(trustRatingBadgeWeight(rows[0]!, rows, true)).toBe(0.5);
  });

  it("uses 0 before window close for one-sided rating", () => {
    const rows = [
      {
        raterId: "buyer",
        rateeId: "producer",
        score: 5,
        voidedAt: null,
      },
    ];
    expect(trustRatingBadgeWeight(rows[0]!, rows, false)).toBe(0);
  });

  it("excludes voided rows (UC-SC-128)", () => {
    const rows = [
      {
        raterId: "buyer",
        rateeId: "producer",
        score: 5,
        voidedAt: new Date(),
      },
    ];
    expect(trustRatingBadgeWeight(rows[0]!, rows, true)).toBe(0);
  });
});

describe("computeTrustBadgeTier", () => {
  it("stays new below established weighted count", () => {
    expect(
      computeTrustBadgeTier([{ score: 5, weight: 1 }], thresholds),
    ).toBe("new");
  });

  it("promotes to established at threshold average", () => {
    expect(
      computeTrustBadgeTier(
        [
          { score: 4, weight: 1 },
          { score: 4, weight: 1 },
          { score: 4, weight: 1 },
        ],
        thresholds,
      ),
    ).toBe("established");
  });

  it("promotes to trusted at higher volume and average", () => {
    const rows = Array.from({ length: 10 }, () => ({
      score: 5,
      weight: 1,
    }));
    expect(computeTrustBadgeTier(rows, thresholds)).toBe("trusted");
  });

  it("falls back to new when volume high but average too low", () => {
    const rows = Array.from({ length: 10 }, () => ({
      score: 3,
      weight: 1,
    }));
    expect(computeTrustBadgeTier(rows, thresholds)).toBe("new");
  });
});
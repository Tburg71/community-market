import { describe, expect, it } from "vitest";

import { buildOrderTrustRatingState } from "./trust-rating-view";

const base = {
  orderStatus: "picked_up",
  pickedUpAt: new Date("2026-12-01T12:00:00.000Z"),
  windowDays: 14,
  now: new Date("2026-12-05T12:00:00.000Z"),
  viewerId: "member_1",
  memberId: "member_1",
  producerId: "producer_1",
  memberDisplayName: "Alex",
  producerDisplayName: "Farm Co",
  ratings: [] as {
    raterId: string;
    rateeId: string;
    score: number;
    feedbackText: string | null;
    submittedAt: Date;
    voidedAt: Date | null;
  }[],
};

describe("buildOrderTrustRatingState", () => {
  it("reveals counterparty when both parties rated", () => {
    const state = buildOrderTrustRatingState({
      ...base,
      ratings: [
        {
          raterId: "member_1",
          rateeId: "producer_1",
          score: 5,
          feedbackText: "Great",
          submittedAt: new Date(),
          voidedAt: null,
        },
        {
          raterId: "producer_1",
          rateeId: "member_1",
          score: 4,
          feedbackText: "Thanks",
          submittedAt: new Date(),
          voidedAt: null,
        },
      ],
    });
    expect(state?.revealed).toBe(true);
    expect(state?.counterpartyRating?.score).toBe(4);
    expect(state?.counterpartyRating?.feedbackText).toBe("Thanks");
  });

  it("keeps counterparty hidden until both submit while window open", () => {
    const state = buildOrderTrustRatingState({
      ...base,
      ratings: [
        {
          raterId: "member_1",
          rateeId: "producer_1",
          score: 5,
          feedbackText: null,
          submittedAt: new Date(),
          voidedAt: null,
        },
      ],
    });
    expect(state?.revealed).toBe(false);
    expect(state?.counterpartyRating).toBeNull();
    expect(state?.myRating?.score).toBe(5);
  });

  it("reveals one-sided counterparty rating after window closes", () => {
    const state = buildOrderTrustRatingState({
      ...base,
      now: new Date("2026-12-20T12:00:00.000Z"),
      ratings: [
        {
          raterId: "producer_1",
          rateeId: "member_1",
          score: 3,
          feedbackText: "Late pickup",
          submittedAt: new Date(),
          voidedAt: null,
        },
      ],
    });
    expect(state?.revealed).toBe(true);
    expect(state?.counterpartyRating?.feedbackText).toBe("Late pickup");
    expect(state?.canSubmit).toBe(false);
  });

  it("returns null for non-counterparty viewer (UC-SC-126)", () => {
    const state = buildOrderTrustRatingState({
      ...base,
      viewerId: "stranger",
    });
    expect(state).toBeNull();
  });
});
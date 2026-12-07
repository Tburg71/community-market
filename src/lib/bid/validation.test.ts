import { describe, expect, it } from "vitest";

import { parsePlaceBidBody } from "./validation";

describe("parsePlaceBidBody (UC-SC-60)", () => {
  it("rejects amount below 1 cent", () => {
    const result = parsePlaceBidBody({ auctionId: "a1", amountCents: 0 });
    expect(result.ok).toBe(false);
  });

  it("accepts valid payload", () => {
    const result = parsePlaceBidBody({ auctionId: "a1", amountCents: 1500 });
    expect(result.ok).toBe(true);
  });
});
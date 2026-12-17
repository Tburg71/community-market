import { describe, expect, it } from "vitest";

import { MEMBER_NOTE_MAX_LENGTH } from "@/lib/order/types";

import { parseConfirmAuctionWinBody } from "./confirm-validation";

describe("parseConfirmAuctionWinBody", () => {
  it("defaults payment to cash", () => {
    const parsed = parseConfirmAuctionWinBody({
      fulfillmentMethod: "pickup",
    });
    expect(parsed.ok).toBe(true);
    if (parsed.ok) {
      expect(parsed.value.paymentPreference).toBe("cash");
    }
  });

  it("accepts optional member note", () => {
    const parsed = parseConfirmAuctionWinBody({
      fulfillmentMethod: "pickup",
      memberNote: " Pickup after 10am ",
    });
    expect(parsed.ok).toBe(true);
    if (parsed.ok) {
      expect(parsed.value.memberNote).toBe("Pickup after 10am");
    }
  });

  it("rejects member note over max length", () => {
    const parsed = parseConfirmAuctionWinBody({
      fulfillmentMethod: "pickup",
      memberNote: "n".repeat(MEMBER_NOTE_MAX_LENGTH + 1),
    });
    expect(parsed.ok).toBe(false);
  });

  it("rejects trade payment", () => {
    const parsed = parseConfirmAuctionWinBody({
      fulfillmentMethod: "pickup",
      paymentPreference: "trade",
    });
    expect(parsed.ok).toBe(false);
  });
});
import { describe, expect, it } from "vitest";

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

  it("rejects trade payment", () => {
    const parsed = parseConfirmAuctionWinBody({
      fulfillmentMethod: "pickup",
      paymentPreference: "trade",
    });
    expect(parsed.ok).toBe(false);
  });
});
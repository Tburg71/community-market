import { describe, expect, it } from "vitest";

import { parseCreateOrderBody } from "./order-validation";

describe("parseCreateOrderBody", () => {
  it("accepts a valid buy-now payload", () => {
    const parsed = parseCreateOrderBody({
      batchId: "b1",
      productId: "p1",
      quantity: 2,
      fulfillmentMethod: "pickup",
      paymentPreference: "cash",
    });
    expect(parsed.ok).toBe(true);
  });

  it("rejects invalid fulfillment", () => {
    const parsed = parseCreateOrderBody({
      batchId: "b1",
      productId: "p1",
      quantity: 1,
      fulfillmentMethod: "ship",
      paymentPreference: "cash",
    });
    expect(parsed.ok).toBe(false);
  });
});
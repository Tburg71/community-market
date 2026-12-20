import { describe, expect, it } from "vitest";

import { MEMBER_NOTE_MAX_LENGTH } from "./types";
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

  it("accepts a product trade payload", () => {
    const parsed = parseCreateOrderBody({
      batchId: "b1",
      productId: "p1",
      quantity: 1,
      fulfillmentMethod: "pickup",
      paymentPreference: "trade",
      saleChannel: "trade",
      memberNote: "Fresh bread",
    });
    expect(parsed.ok).toBe(true);
    if (parsed.ok) {
      expect(parsed.value.saleChannel).toBe("trade");
    }
  });

  it("accepts trade channel without member note", () => {
    const parsed = parseCreateOrderBody({
      batchId: "b1",
      productId: "p1",
      quantity: 1,
      fulfillmentMethod: "pickup",
      paymentPreference: "trade",
      saleChannel: "trade",
    });
    expect(parsed.ok).toBe(true);
  });

  it("rejects trade channel with non-trade payment", () => {
    const parsed = parseCreateOrderBody({
      batchId: "b1",
      productId: "p1",
      quantity: 1,
      fulfillmentMethod: "pickup",
      paymentPreference: "cash",
      saleChannel: "trade",
    });
    expect(parsed.ok).toBe(false);
  });

  it("accepts skills trade payload", () => {
    const parsed = parseCreateOrderBody({
      saleChannel: "trade",
      paymentPreference: "trade",
      skillWantedIds: ["sw1", "sw2"],
      memberNote: "Weekend help",
      fulfillmentMethod: "pickup",
    });
    expect(parsed.ok).toBe(true);
  });

  it("rejects member note longer than the max length", () => {
    const parsed = parseCreateOrderBody({
      batchId: "b1",
      productId: "p1",
      quantity: 1,
      fulfillmentMethod: "pickup",
      paymentPreference: "cash",
      memberNote: "x".repeat(MEMBER_NOTE_MAX_LENGTH + 1),
    });
    expect(parsed.ok).toBe(false);
  });

  it("serializes member note in parsed buy-now payload", () => {
    const parsed = parseCreateOrderBody({
      batchId: "b1",
      productId: "p1",
      quantity: 1,
      fulfillmentMethod: "pickup",
      paymentPreference: "cash",
      memberNote: "  Strawberry and vanilla  ",
    });
    expect(parsed.ok).toBe(true);
    if (parsed.ok && "memberNote" in parsed.value) {
      expect(parsed.value.memberNote).toBe("Strawberry and vanilla");
    }
  });

  it("accepts MTO offering fields with pickupLocalDate", () => {
    const parsed = parseCreateOrderBody({
      batchId: "offering-1",
      offeringBatchId: "offering-1",
      pickupLocalDate: "2026-12-25",
      productId: "p1",
      quantity: 1,
      fulfillmentMethod: "pickup",
      paymentPreference: "cash",
    });
    expect(parsed.ok).toBe(true);
  });

  it("rejects invalid pickupLocalDate format", () => {
    const parsed = parseCreateOrderBody({
      batchId: "offering-1",
      pickupLocalDate: "12/25/2026",
      productId: "p1",
      quantity: 1,
      fulfillmentMethod: "pickup",
      paymentPreference: "cash",
    });
    expect(parsed.ok).toBe(false);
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
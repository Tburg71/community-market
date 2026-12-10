import { describe, expect, it, vi } from "vitest";

vi.mock("@/lib/sms/app-base-url", () => ({
  resolveAppBaseUrl: () => "https://example.test",
}));

import {
  groupingSmsLabel,
  renderBatchReadyDeliveryBody,
  renderBatchReadyPickupBody,
  renderBidClosedByPurchaseBody,
  renderBidHighBody,
  renderKeywordNewBatchBody,
  renderKeywordNewProductBody,
  renderOrderCreatedBody,
  renderPickupReminderBody,
  renderProducerApplicationDeniedBody,
  renderTradeOfferBody,
} from "@/lib/sms/templates/section82";

describe("§8.2 SMS template bodies", () => {
  it("renders order created with channel and deep link", () => {
    const body = renderOrderCreatedBody({
      memberFirstName: "Alex",
      channelLabel: "Bid",
      itemCount: 2,
      fulfillment: "pickup",
      orderId: "ord_1",
    });
    expect(body).toContain("New order from Alex (Bid)");
    expect(body).toContain("2 items, pickup");
    expect(body).toContain("https://example.test/producer/orders/ord_1");
  });

  it("renders trade offer with skills and note", () => {
    const body = renderTradeOfferBody({
      memberName: "Alex",
      skillsList: "Farm labor",
      shortNote: "Weekend mornings",
      orderId: "ord_trade",
    });
    expect(body).toContain("New trade offer from Alex for Farm labor");
    expect(body).toContain("'Weekend mornings'");
  });

  it("uses Bid wording in bid high template", () => {
    const body = renderBidHighBody({
      productName: "Raw milk",
      amountCents: 1200,
      memberName: "Sam",
      batchId: "batch_1",
    });
    expect(body).toContain("New bid on Raw milk: $12.00 from Sam");
    expect(body).not.toContain("Auction");
  });

  it("includes grouping label for keyword product alert", () => {
    const body = renderKeywordNewProductBody({
      grouping: "livestock",
      productName: "Goat share",
      producerName: "Hill Farm",
      city: "Austin",
      postalCode: "78701",
      productId: "prod_1",
    });
    expect(body).toContain("New in Livestock:");
    expect(body).toContain("Hill Farm (Austin, 78701)");
  });

  it("renders keyword batch ready date", () => {
    const body = renderKeywordNewBatchBody({
      grouping: "food",
      productName: "Eggs",
      producerName: "Farm",
      readyDate: new Date("2026-06-15T12:00:00.000Z"),
      productId: "prod_1",
    });
    expect(body).toContain("New batch in Food:");
    expect(body).toContain("Ready ");
  });

  it("renders batch ready pickup and delivery variants", () => {
    const pickup = renderBatchReadyPickupBody({
      producerName: "Farm",
      fullPickupAddress: "1 Main St, Austin, TX 78701",
      paymentMethods: "cash/trade",
      orderId: "ord_1",
    });
    expect(pickup).toContain("Pick up at 1 Main St");

    const delivery = renderBatchReadyDeliveryBody({
      producerName: "Farm",
      paymentMethods: "cash",
      orderId: "ord_1",
    });
    expect(delivery).toContain("ready for delivery to your ZIP");
  });

  it("renders pickup reminder template", () => {
    const body = renderPickupReminderBody({
      producerName: "Farm",
      pickupWindow: "Sat, Jun 15 9:00 AM–12:00 PM",
      orderId: "ord_1",
    });
    expect(body).toContain("ready for pickup today");
  });

  it("renders buy-now closed bid copy", () => {
    const body = renderBidClosedByPurchaseBody({
      productName: "Honey",
      purchaseKind: "Buy Now",
      batchId: "batch_1",
    });
    expect(body).toContain("closed by a Buy Now purchase");
  });

  it("renders producer denied with reason", () => {
    const body = renderProducerApplicationDeniedBody({
      reason: "Incomplete application",
    });
    expect(body).toContain("not approved");
    expect(body).toContain("Incomplete application");
  });

  it("capitalizes grouping labels", () => {
    expect(groupingSmsLabel("livestock")).toBe("Livestock");
    expect(groupingSmsLabel("food")).toBe("Food");
  });
});
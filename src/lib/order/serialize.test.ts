import { describe, expect, it } from "vitest";

import { FulfillmentKind, OrderStatus, PaymentPref, SaleChannel } from "@prisma/client";

import { serializeOrderSummary } from "./serialize";

describe("serializeOrderSummary", () => {
  it("includes memberNote when set", () => {
    const now = new Date("2025-01-15T12:00:00.000Z");
    const order = {
      id: "ord_1",
      memberId: "m1",
      producerId: "p1",
      batchId: "b1",
      status: OrderStatus.ordered,
      paymentPreference: PaymentPref.cash,
      memberNote: "Blueberry jam only",
      saleChannel: SaleChannel.buy_now,
      winningBidId: null,
      fulfillmentMethod: FulfillmentKind.pickup,
      pickupLocationSnapshot: null,
      deliveryFeeCents: null,
      settledAmountCents: null,
      settledNotes: null,
      pickedUpSource: null,
      requestedAt: now,
      readyAt: null,
      pickedUpAt: null,
    };
    const items = [
      {
        id: "oi1",
        orderId: "ord_1",
        productId: "prod_1",
        quantity: 2,
        unitPriceCents: 800,
      },
    ];

    const summary = serializeOrderSummary(order, items);

    expect(summary.memberNote).toBe("Blueberry jam only");
    expect(summary.ref).toBe("ord_1");
    expect(summary.items).toHaveLength(1);
    expect(summary.items[0]?.quantity).toBe(2);
  });

  it("returns null memberNote when absent", () => {
    const now = new Date("2025-01-15T12:00:00.000Z");
    const order = {
      id: "ord_2",
      memberId: "m1",
      producerId: "p1",
      batchId: "b1",
      status: OrderStatus.ordered,
      paymentPreference: PaymentPref.cash,
      memberNote: null,
      saleChannel: SaleChannel.buy_now,
      winningBidId: null,
      fulfillmentMethod: FulfillmentKind.pickup,
      pickupLocationSnapshot: null,
      deliveryFeeCents: null,
      settledAmountCents: null,
      settledNotes: null,
      pickedUpSource: null,
      requestedAt: now,
      readyAt: null,
      pickedUpAt: null,
    };

    const summary = serializeOrderSummary(order, []);

    expect(summary.memberNote).toBeNull();
  });
});
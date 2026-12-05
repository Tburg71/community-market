import type { FulfillmentKind, Order, OrderItem, PaymentPref } from "@prisma/client";

export type OrderSummaryDto = {
  ref: string;
  status: Order["status"];
  saleChannel: Order["saleChannel"];
  fulfillmentMethod: FulfillmentKind;
  paymentPreference: PaymentPref;
  memberNote: string | null;
  deliveryFeeCents: number | null;
  requestedAt: string;
  items: Array<{
    productId: string;
    quantity: number;
    unitPriceCents: number;
  }>;
};

export function serializeOrderSummary(
  order: Order,
  items: OrderItem[],
): OrderSummaryDto {
  return {
    ref: order.id,
    status: order.status,
    saleChannel: order.saleChannel,
    fulfillmentMethod: order.fulfillmentMethod,
    paymentPreference: order.paymentPreference,
    memberNote: order.memberNote,
    deliveryFeeCents: order.deliveryFeeCents,
    requestedAt: order.requestedAt.toISOString(),
    items: items.map((item) => ({
      productId: item.productId,
      quantity: item.quantity,
      unitPriceCents: item.unitPriceCents,
    })),
  };
}
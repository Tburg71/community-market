import type { FulfillmentKind, SaleChannel } from "@prisma/client";

import { prisma } from "@/lib/db";
import { resolveAppBaseUrl } from "@/lib/sms/app-base-url";
import { sendTransactionalSms } from "@/lib/sms/send-transactional";

function memberFirstName(displayName: string): string {
  const trimmed = displayName.trim();
  if (!trimmed) return "A member";
  const first = trimmed.split(/\s+/)[0];
  return first ?? trimmed;
}

function saleChannelLabel(channel: SaleChannel): string {
  switch (channel) {
    case "buy_now":
      return "Buy now";
    case "trade":
      return "Trade";
    case "auction":
      return "Bid";
    case "queue":
      return "Queue";
    default:
      return channel;
  }
}

function fulfillmentLabel(method: FulfillmentKind): string {
  return method === "delivery" ? "delivery" : "pickup";
}

async function loadProducerPhone(producerId: string): Promise<string | null> {
  const row = await prisma.person.findUnique({
    where: { id: producerId },
    select: { phoneE164: true, smsOptIn: true },
  });
  if (!row?.phoneE164?.trim() || row.smsOptIn === false) {
    return null;
  }
  return row.phoneE164.trim();
}

export async function dispatchOrderCreatedNotification(input: {
  orderId: string;
  producerId: string;
  memberId: string;
  batchId: string | null;
}): Promise<void> {
  const producerPhone = await loadProducerPhone(input.producerId);
  if (!producerPhone) return;

  const order = await prisma.order.findUnique({
    where: { id: input.orderId },
    select: {
      saleChannel: true,
      fulfillmentMethod: true,
      member: { select: { displayName: true } },
      items: { select: { quantity: true } },
    },
  });

  if (!order) return;

  const itemCount = order.items.reduce((sum, item) => sum + item.quantity, 0);
  const itemsLabel = itemCount === 1 ? "1 item" : `${itemCount} items`;
  const memberName = memberFirstName(order.member.displayName);
  const channel = saleChannelLabel(order.saleChannel);
  const fulfillment = fulfillmentLabel(order.fulfillmentMethod);
  const link = `${resolveAppBaseUrl()}/producer/orders/${input.orderId}`;

  const body = `New order from ${memberName} (${channel}): ${itemsLabel}, ${fulfillment}. ${link}`;
  await sendTransactionalSms({ to: producerPhone, body });
}

export function dispatchOrderCancelledNotification(input: {
  orderId: string;
  producerId: string;
  memberId: string;
  batchId: string | null;
  cancelledBy?: "member" | "producer";
  cancelReason?: string;
}): void {
  console.info("order cancelled notification (SMS deferred)", input);
}
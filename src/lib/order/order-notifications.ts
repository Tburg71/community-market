import type { FulfillmentKind, SaleChannel } from "@prisma/client";

import { prisma } from "@/lib/db";
import { loadTransactionalSmsTarget } from "@/lib/sms/person-phone";
import { sendTransactionalSms } from "@/lib/sms/send-transactional";
import {
  memberFirstName,
  renderOrderCreatedBody,
  renderTradeOfferBody,
} from "@/lib/sms/templates";
import { SMS_TEMPLATE_KEYS } from "@/lib/sms/templates/keys";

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

function fulfillmentLabel(method: FulfillmentKind): "pickup" | "delivery" {
  return method === "delivery" ? "delivery" : "pickup";
}

export async function dispatchOrderCreatedNotification(input: {
  orderId: string;
  producerId: string;
  memberId: string;
  batchId: string | null;
}): Promise<void> {
  const producer = await loadTransactionalSmsTarget(input.producerId);
  if (!producer) return;

  const order = await prisma.order.findUnique({
    where: { id: input.orderId },
    select: {
      saleChannel: true,
      fulfillmentMethod: true,
      memberNote: true,
      member: { select: { displayName: true } },
      items: { select: { quantity: true } },
      skillsWanted: {
        select: { skillWanted: { select: { skill: true } } },
      },
    },
  });

  if (!order) return;

  const skillLabels = (order.skillsWanted ?? []).map(
    (row) => row.skillWanted.skill,
  );
  if (skillLabels.length > 0) {
    const body = renderTradeOfferBody({
      memberName: memberFirstName(order.member.displayName),
      skillsList: skillLabels.join(", "),
      shortNote: order.memberNote?.trim() ?? "",
      orderId: input.orderId,
    });
    await sendTransactionalSms({
      to: producer.phone,
      personId: producer.personId,
      templateKey: SMS_TEMPLATE_KEYS.tradeOffer,
      body,
    });
    return;
  }

  const itemCount = order.items.reduce((sum, item) => sum + item.quantity, 0);
  const body = renderOrderCreatedBody({
    memberFirstName: memberFirstName(order.member.displayName),
    channelLabel: saleChannelLabel(order.saleChannel),
    itemCount,
    fulfillment: fulfillmentLabel(order.fulfillmentMethod),
    orderId: input.orderId,
  });
  await sendTransactionalSms({
    to: producer.phone,
    personId: producer.personId,
    templateKey: SMS_TEMPLATE_KEYS.orderCreated,
    body,
  });
}

export async function dispatchSkillsTradeOrderNotification(input: {
  orderId: string;
  producerId: string;
  memberId: string;
  skillLabels: string[];
  memberNote: string;
}): Promise<void> {
  await dispatchOrderCreatedNotification({
    orderId: input.orderId,
    producerId: input.producerId,
    memberId: input.memberId,
    batchId: null,
  });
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
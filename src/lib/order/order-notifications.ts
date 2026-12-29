import type { FulfillmentKind, SaleChannel } from "@prisma/client";

import { prisma } from "@/lib/db";
import { reportServerMessage } from "@/lib/observability/report-server-error";
import { loadTransactionalSmsTarget } from "@/lib/sms/person-phone";
import { sendTransactionalSms } from "@/lib/sms/send-transactional";
import {
  memberFirstName,
  renderOrderCancelledMemberBody,
  renderOrderCancelledProducerBody,
  renderOrderCreatedBody,
  renderOrderUpdatedBody,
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

function orderCancelledProductLabel(order: {
  batch: { product: { name: string } } | null;
  items: Array<{ product: { name: string } }>;
  skillsWanted: Array<{ skillWanted: { skill: string } }>;
}): string {
  const fromBatch = order.batch?.product.name?.trim();
  if (fromBatch) return fromBatch;
  const fromItem = order.items[0]?.product.name?.trim();
  if (fromItem) return fromItem;
  const skills = order.skillsWanted
    .map((row) => row.skillWanted.skill.trim())
    .filter(Boolean);
  if (skills.length > 0) return skills.join(", ");
  return "your order";
}

export type OrderUpdatedChangeFlags = {
  quantity: boolean;
  pickupDate: boolean;
  pickupLocation: boolean;
};

function summarizeOrderUpdatedChanges(changes: OrderUpdatedChangeFlags): string {
  const parts: string[] = [];
  if (changes.quantity) parts.push("quantity");
  if (changes.pickupDate) parts.push("pickup date");
  if (changes.pickupLocation) parts.push("pickup location");
  return parts.join(", ") || "details";
}

export async function dispatchOrderUpdatedNotification(input: {
  orderId: string;
  producerId: string;
  memberId: string;
  batchId: string | null;
  changes: OrderUpdatedChangeFlags;
}): Promise<void> {
  if (
    !input.changes.quantity &&
    !input.changes.pickupDate &&
    !input.changes.pickupLocation
  ) {
    return;
  }

  const producer = await loadTransactionalSmsTarget(input.producerId);
  if (!producer) {
    reportServerMessage("order_updated_sms_skipped_no_producer_phone", "warning", {
      subsystem: "sms",
      templateKey: SMS_TEMPLATE_KEYS.orderUpdated,
      orderId: input.orderId,
      producerId: input.producerId,
    });
    return;
  }

  const order = await prisma.order.findUnique({
    where: { id: input.orderId },
    select: {
      member: { select: { displayName: true } },
      skillsWanted: { take: 1, select: { skillWantedId: true } },
    },
  });
  if (!order || order.skillsWanted.length > 0) return;

  const body = renderOrderUpdatedBody({
    memberFirstName: memberFirstName(order.member.displayName),
    changeSummary: summarizeOrderUpdatedChanges(input.changes),
    orderId: input.orderId,
  });

  await sendTransactionalSms({
    to: producer.phone,
    personId: producer.personId,
    templateKey: SMS_TEMPLATE_KEYS.orderUpdated,
    body,
  });
}

export async function dispatchOrderCancelledNotification(input: {
  orderId: string;
  producerId: string;
  memberId: string;
  batchId: string | null;
  cancelledBy?: "member" | "producer";
  cancelReason?: string;
}): Promise<void> {
  const cancelledBy = input.cancelledBy ?? "member";
  const recipientId =
    cancelledBy === "producer" ? input.memberId : input.producerId;

  const target = await loadTransactionalSmsTarget(recipientId);
  if (!target) return;

  const order = await prisma.order.findUnique({
    where: { id: input.orderId },
    select: {
      batch: { select: { product: { select: { name: true } } } },
      items: {
        take: 1,
        select: { product: { select: { name: true } } },
      },
      skillsWanted: {
        take: 3,
        select: { skillWanted: { select: { skill: true } } },
      },
      producer: { select: { displayName: true } },
      member: { select: { displayName: true } },
    },
  });
  if (!order) return;

  const productName = orderCancelledProductLabel(order);

  const body =
    cancelledBy === "producer"
      ? renderOrderCancelledMemberBody({
          productName,
          producerName: order.producer.displayName,
          cancelReason: input.cancelReason,
          orderId: input.orderId,
        })
      : renderOrderCancelledProducerBody({
          memberFirstName: memberFirstName(order.member.displayName),
          productName,
          orderId: input.orderId,
        });

  await sendTransactionalSms({
    to: target.phone,
    personId: target.personId,
    templateKey: SMS_TEMPLATE_KEYS.orderCancelled,
    body,
  });
}
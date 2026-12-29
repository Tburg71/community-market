import { prisma } from "@/lib/db";
import { pickupWindowStart } from "@/lib/member/browse-catalog";
import { resolveAppBaseUrl } from "@/lib/sms/app-base-url";
import { loadTransactionalSmsTarget } from "@/lib/sms/person-phone";
import { sendTransactionalSms } from "@/lib/sms/send-transactional";
import { renderBatchCancelledBody } from "@/lib/sms/templates";
import { SMS_TEMPLATE_KEYS } from "@/lib/sms/templates/keys";

import { notifyBidCancelledToMembers } from "@/lib/auction/bid-cancel-sms";

export type BatchCancelNotificationResult = {
  memberIds: string[];
  producerId: string | null;
  ordersCancelled: number;
  queueEntriesCancelled: number;
  auctionsCancelled: number;
  biddersNotified: number;
};

/** Transactional cancel notifications for affected members (§8.2). */
export async function dispatchBatchCancelNotifications(
  batchId: string,
  productId: string,
  counts: {
    ordersCancelled: number;
    queueEntriesCancelled: number;
    auctionsCancelled: number;
    bidsLost: number;
    memberIds: string[];
    bidRecipients: Array<{ memberId: string; bidId: string }>;
  },
): Promise<BatchCancelNotificationResult> {
  const context = await prisma.batch.findUnique({
    where: { id: batchId },
    select: {
      effectivePickupWindow: true,
      product: {
        select: { name: true, producerId: true },
      },
    },
  });

  const memberList = counts.memberIds;
  const batchDate = context
    ? pickupWindowStart(context.effectivePickupWindow)
    : null;
  const productName = context?.product.name ?? "your product";

  const ordersByMember = new Map<string, string>();
  if (memberList.length > 0) {
    const orders = await prisma.order.findMany({
      where: { batchId, memberId: { in: memberList } },
      select: { id: true, memberId: true },
      orderBy: { requestedAt: "desc" },
    });
    for (const order of orders) {
      if (!ordersByMember.has(order.memberId)) {
        ordersByMember.set(order.memberId, order.id);
      }
    }
  }

  let biddersNotified = 0;
  if (counts.auctionsCancelled > 0 && counts.bidRecipients.length > 0) {
    biddersNotified = await notifyBidCancelledToMembers({
      batchId,
      productName,
      recipients: counts.bidRecipients,
    });
  }

  const batchCancelMemberIds = new Set<string>();
  if (counts.ordersCancelled > 0) {
    const rows = await prisma.order.findMany({
      where: { batchId, memberId: { in: memberList } },
      select: { memberId: true },
    });
    for (const row of rows) batchCancelMemberIds.add(row.memberId);
  }
  if (counts.queueEntriesCancelled > 0) {
    const rows = await prisma.queueEntry.findMany({
      where: {
        batchId,
        memberId: { in: memberList },
        status: "cancelled",
      },
      select: { memberId: true },
    });
    for (const row of rows) batchCancelMemberIds.add(row.memberId);
  }

  for (const memberId of batchCancelMemberIds) {
    const target = await loadTransactionalSmsTarget(memberId);
    if (!target) continue;
    const orderId = ordersByMember.get(memberId);
    const detailLink = orderId
      ? `${resolveAppBaseUrl()}/order/${orderId}`
      : `${resolveAppBaseUrl()}/p/${productId}`;
    const body = renderBatchCancelledBody({
      productName,
      batchDate,
      detailLink,
    });
    await sendTransactionalSms({
      to: target.phone,
      personId: target.personId,
      templateKey: SMS_TEMPLATE_KEYS.batchCancelled,
      body,
    });
  }

  return {
    memberIds: memberList,
    producerId: context?.product.producerId ?? null,
    ordersCancelled: counts.ordersCancelled,
    queueEntriesCancelled: counts.queueEntriesCancelled,
    auctionsCancelled: counts.auctionsCancelled,
    biddersNotified: Math.max(biddersNotified, counts.bidsLost),
  };
}

export type BatchPauseAuctionNotificationResult = {
  biddersNotified: number;
};

export async function dispatchBatchPauseAuctionNotifications(
  batchId: string,
  bidsLost: number,
  bidRecipients: Array<{ memberId: string; bidId: string }>,
): Promise<BatchPauseAuctionNotificationResult> {
  if (bidsLost <= 0 || bidRecipients.length === 0) {
    return { biddersNotified: 0 };
  }
  const batch = await prisma.batch.findUnique({
    where: { id: batchId },
    select: { product: { select: { name: true } } },
  });
  const productName = batch?.product.name ?? "this product";
  const biddersNotified = await notifyBidCancelledToMembers({
    batchId,
    productName,
    recipients: bidRecipients,
  });
  return { biddersNotified };
}
import type { Prisma } from "@prisma/client";

import { pickNextActiveBidAfter } from "@/lib/auction/bid-ranking";
import { releaseBatchStock } from "@/lib/batch/stock-reservation";

export type MemberRemovalBidPromotion = {
  memberId: string;
  bidId: string;
  productName: string;
  amountCents: number;
  confirmWindowHours: number;
};

export type MemberRemovalCascadeResult = {
  ordersCancelled: number;
  queueEntriesCancelled: number;
  bidsLost: number;
  bidPromotions: MemberRemovalBidPromotion[];
};

/** §9.2 member cascade — orders, queue, bids (with provisional win promotion). */
export async function cascadeMemberRemoval(
  tx: Prisma.TransactionClient,
  memberId: string,
  now: Date = new Date(),
): Promise<MemberRemovalCascadeResult> {
  const bidPromotions: MemberRemovalBidPromotion[] = [];

  const provisionalWins = await tx.auction.findMany({
    where: {
      status: "closed",
      winningBid: { memberId, status: "provisional" },
    },
    select: {
      id: true,
      confirmWindowHours: true,
      winningBidId: true,
      batch: {
        select: {
          product: { select: { name: true } },
        },
      },
    },
  });

  for (const auction of provisionalWins) {
    if (!auction.winningBidId) continue;

    await tx.bid.update({
      where: { id: auction.winningBidId },
      data: { status: "lost" },
    });

    const bids = await tx.bid.findMany({
      where: { auctionId: auction.id },
      select: {
        id: true,
        memberId: true,
        amountCents: true,
        placedAt: true,
        status: true,
      },
    });

    const next = pickNextActiveBidAfter(bids, auction.winningBidId);
    if (next) {
      await tx.bid.update({
        where: { id: next.id },
        data: { status: "provisional" },
      });
      await tx.auction.update({
        where: { id: auction.id },
        data: { winningBidId: next.id, closedAt: now },
      });
      bidPromotions.push({
        memberId: next.memberId,
        bidId: next.id,
        productName: auction.batch.product.name,
        amountCents: next.amountCents,
        confirmWindowHours: auction.confirmWindowHours,
      });
    } else {
      await tx.auction.update({
        where: { id: auction.id },
        data: { winningBidId: null },
      });
    }
  }

  const activeBidUpdate = await tx.bid.updateMany({
    where: {
      memberId,
      status: { in: ["active", "provisional"] },
    },
    data: { status: "lost" },
  });

  const cancellableOrders = await tx.order.findMany({
    where: {
      memberId,
      status: { in: ["ordered", "ready"] },
    },
    select: {
      id: true,
      batchId: true,
      items: { select: { quantity: true } },
    },
  });

  if (cancellableOrders.length > 0) {
    await tx.order.updateMany({
      where: { id: { in: cancellableOrders.map((o) => o.id) } },
      data: { status: "cancelled" },
    });
    for (const order of cancellableOrders) {
      if (!order.batchId) continue;
      const units = order.items.reduce((sum, item) => sum + item.quantity, 0);
      if (units > 0) {
        await releaseBatchStock(tx, order.batchId, units);
      }
    }
  }

  const queueUpdate = await tx.queueEntry.updateMany({
    where: {
      memberId,
      status: { in: ["waiting", "notified"] },
    },
    data: { status: "cancelled" },
  });

  await tx.keywordAlert.deleteMany({ where: { memberId } });
  await tx.productSubscription.deleteMany({ where: { memberId } });
  await tx.paymentQR.updateMany({
    where: { personId: memberId, status: "active" },
    data: { status: "removed" },
  });

  return {
    ordersCancelled: cancellableOrders.length,
    queueEntriesCancelled: queueUpdate.count,
    bidsLost: activeBidUpdate.count,
    bidPromotions,
  };
}
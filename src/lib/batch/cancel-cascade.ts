import type { Prisma } from "@prisma/client";

import { releaseMtoDayCapForOrderBatch } from "./mto-day-cap-reservation";
import { releaseBatchStock } from "./stock-reservation";

export type BatchCancelCascadeCounts = {
  ordersCancelled: number;
  queueEntriesCancelled: number;
  auctionsCancelled: number;
  bidsLost: number;
  memberIds: string[];
  bidRecipients: CancelOpenAuctionsBidRecipient[];
};

export type CancelOpenAuctionsBidRecipient = {
  memberId: string;
  bidId: string;
};

export type CancelOpenAuctionsResult = {
  auctionsCancelled: number;
  bidsLost: number;
  bidRecipients: CancelOpenAuctionsBidRecipient[];
};

/**
 * Cancels open auctions on a batch, marks active bids lost, and releases reserved stock.
 */
export async function cancelOpenAuctionsOnBatch(
  tx: Prisma.TransactionClient,
  batchId: string,
  now: Date = new Date(),
): Promise<CancelOpenAuctionsResult> {
  const openAuctions = await tx.auction.findMany({
    where: { batchId, status: "open" },
    select: { id: true, quantity: true },
  });

  if (openAuctions.length === 0) {
    return { auctionsCancelled: 0, bidsLost: 0, bidRecipients: [] };
  }

  const auctionIds = openAuctions.map((row) => row.id);

  const activeBids = await tx.bid.findMany({
    where: {
      auctionId: { in: auctionIds },
      status: { in: ["active", "provisional"] },
    },
    select: { id: true, memberId: true },
  });

  const bidUpdate = await tx.bid.updateMany({
    where: {
      auctionId: { in: auctionIds },
      status: { in: ["active", "provisional"] },
    },
    data: { status: "lost" },
  });

  await tx.auction.updateMany({
    where: { id: { in: auctionIds } },
    data: { status: "cancelled", closedAt: now },
  });

  for (const auction of openAuctions) {
    await releaseBatchStock(tx, batchId, auction.quantity);
  }

  return {
    auctionsCancelled: openAuctions.length,
    bidsLost: bidUpdate.count,
    bidRecipients: activeBids.map((row) => ({
      memberId: row.memberId,
      bidId: row.id,
    })),
  };
}

export async function executeBatchCancelCascade(
  tx: Prisma.TransactionClient,
  batchId: string,
  now: Date = new Date(),
): Promise<BatchCancelCascadeCounts> {
  const memberIds = new Set<string>();

  const openAuctions = await tx.auction.findMany({
    where: { batchId, status: "open" },
    select: { id: true },
  });

  if (openAuctions.length > 0) {
    const bids = await tx.bid.findMany({
      where: {
        auctionId: { in: openAuctions.map((row) => row.id) },
        status: { in: ["active", "provisional"] },
      },
      select: { memberId: true },
    });
    for (const bid of bids) memberIds.add(bid.memberId);
  }

  const auctionResult = await cancelOpenAuctionsOnBatch(tx, batchId, now);

  const cancellableOrders = await tx.order.findMany({
    where: {
      batchId,
      status: { in: ["ordered", "ready"] },
    },
    select: {
      id: true,
      memberId: true,
      items: { select: { quantity: true } },
    },
  });

  for (const order of cancellableOrders) {
    memberIds.add(order.memberId);
  }

  if (cancellableOrders.length > 0) {
    await tx.order.updateMany({
      where: {
        id: { in: cancellableOrders.map((order) => order.id) },
      },
      data: { status: "cancelled" },
    });

    for (const order of cancellableOrders) {
      const units = order.items.reduce((sum, item) => sum + item.quantity, 0);
      if (units > 0) {
        await releaseBatchStock(tx, batchId, units);
        await releaseMtoDayCapForOrderBatch(tx, batchId, units);
      }
    }
  }

  const queueRows = await tx.queueEntry.findMany({
    where: {
      batchId,
      status: { in: ["waiting", "notified"] },
    },
    select: { id: true, memberId: true },
  });

  for (const row of queueRows) {
    memberIds.add(row.memberId);
  }

  const queueUpdate = await tx.queueEntry.updateMany({
    where: {
      batchId,
      status: { in: ["waiting", "notified"] },
    },
    data: { status: "cancelled" },
  });

  return {
    ordersCancelled: cancellableOrders.length,
    queueEntriesCancelled: queueUpdate.count,
    auctionsCancelled: auctionResult.auctionsCancelled,
    bidsLost: auctionResult.bidsLost,
    memberIds: [...memberIds],
    bidRecipients: auctionResult.bidRecipients,
  };
}
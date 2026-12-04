import { prisma } from "@/lib/db";

export type BatchCancelNotificationResult = {
  memberIds: string[];
  producerId: string | null;
  ordersCancelled: number;
  queueEntriesCancelled: number;
  auctionsCancelled: number;
  biddersNotified: number;
};

/** Transactional cancel notifications (SMS deferred). */
export async function dispatchBatchCancelNotifications(
  batchId: string,
  productId: string,
  counts: {
    ordersCancelled: number;
    queueEntriesCancelled: number;
    auctionsCancelled: number;
    bidsLost: number;
    memberIds: string[];
  },
): Promise<BatchCancelNotificationResult> {
  const product = await prisma.product.findUnique({
    where: { id: productId },
    select: { producerId: true },
  });

  const memberList = counts.memberIds;

  if (
    counts.ordersCancelled > 0 ||
    counts.queueEntriesCancelled > 0 ||
    counts.bidsLost > 0
  ) {
    console.info("batch cancel notifications (SMS deferred)", {
      batchId,
      productId,
      ordersCancelled: counts.ordersCancelled,
      queueEntriesCancelled: counts.queueEntriesCancelled,
      auctionsCancelled: counts.auctionsCancelled,
      biddersNotified: counts.bidsLost,
      membersNotified: memberList.length,
      producerId: product?.producerId ?? null,
    });
  }

  return {
    memberIds: memberList,
    producerId: product?.producerId ?? null,
    ordersCancelled: counts.ordersCancelled,
    queueEntriesCancelled: counts.queueEntriesCancelled,
    auctionsCancelled: counts.auctionsCancelled,
    biddersNotified: counts.bidsLost,
  };
}

export type BatchPauseAuctionNotificationResult = {
  biddersNotified: number;
};

export async function dispatchBatchPauseAuctionNotifications(
  batchId: string,
  bidsLost: number,
): Promise<BatchPauseAuctionNotificationResult> {
  if (bidsLost > 0) {
    console.info("batch pause auction notifications (SMS deferred)", {
      batchId,
      bidsLost,
    });
  }
  return { biddersNotified: bidsLost };
}
import type { Prisma } from "@prisma/client";

import { executeBatchCancelCascade } from "@/lib/batch/cancel-cascade";

export type ProducerRemovalCascadeResult = {
  batchesCancelled: number;
  ordersCancelled: number;
  queueEntriesCancelled: number;
  auctionsCancelled: number;
  bidsLost: number;
  productsPaused: number;
};

/** §9.2 producer cascade — batches, orders, queue, products paused, locations/skills/QR. */
export async function cascadeProducerRemoval(
  tx: Prisma.TransactionClient,
  producerId: string,
  now: Date = new Date(),
): Promise<ProducerRemovalCascadeResult> {
  const productIds = (
    await tx.product.findMany({
      where: { producerId },
      select: { id: true },
    })
  ).map((row) => row.id);

  let batchesCancelled = 0;
  let ordersCancelled = 0;
  let queueEntriesCancelled = 0;
  let auctionsCancelled = 0;
  let bidsLost = 0;

  if (productIds.length > 0) {
    const openBatches = await tx.batch.findMany({
      where: {
        productId: { in: productIds },
        status: { in: ["scheduled", "open", "closed", "ready"] },
      },
      select: { id: true },
    });

    for (const batch of openBatches) {
      const counts = await executeBatchCancelCascade(tx, batch.id, now);
      await tx.batch.update({
        where: { id: batch.id },
        data: { status: "cancelled", paused: false },
      });
      batchesCancelled += 1;
      ordersCancelled += counts.ordersCancelled;
      queueEntriesCancelled += counts.queueEntriesCancelled;
      auctionsCancelled += counts.auctionsCancelled;
      bidsLost += counts.bidsLost;
    }

    const productQueueUpdate = await tx.queueEntry.updateMany({
      where: {
        productId: { in: productIds },
        status: { in: ["waiting", "notified"] },
      },
      data: { status: "cancelled" },
    });
    queueEntriesCancelled += productQueueUpdate.count;
  }

  const producerOrders = await tx.order.updateMany({
    where: {
      producerId,
      status: { in: ["ordered", "ready"] },
    },
    data: { status: "cancelled" },
  });
  ordersCancelled += producerOrders.count;

  const productsPaused = await tx.product.updateMany({
    where: { producerId, status: "active" },
    data: { status: "paused" },
  });

  await tx.pickupLocation.updateMany({
    where: { producerId, status: "active" },
    data: { status: "removed" },
  });

  await tx.skillWanted.updateMany({
    where: { producerId, status: "active" },
    data: { status: "removed" },
  });

  await tx.paymentQR.updateMany({
    where: { personId: producerId, status: "active" },
    data: { status: "removed" },
  });

  return {
    batchesCancelled,
    ordersCancelled,
    queueEntriesCancelled,
    auctionsCancelled,
    bidsLost,
    productsPaused: productsPaused.count,
  };
}
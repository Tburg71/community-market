import { prisma } from "@/lib/db";

import { dispatchBatchReadyNotifications } from "./open-notifications";
import { markBatchReadyErrorForStatus } from "./transitions";
import { BatchServiceError } from "./service";
import { serializeBatch, type SerializedBatch } from "./serialize";

const batchInclude = {
  product: { select: { id: true, name: true } },
  pickupLocation: {
    select: { id: true, label: true, city: true, postalCode: true, state: true },
  },
} as const;

export type MarkBatchReadyResult = {
  batch: SerializedBatch;
  alreadyReady: boolean;
  ordersUpdated: number;
  notifiedOrderCount: number;
};

export async function markProducerBatchReady(
  producerId: string,
  batchId: string,
  now: Date = new Date(),
): Promise<MarkBatchReadyResult> {
  const existing = await prisma.batch.findFirst({
    where: { id: batchId, product: { producerId } },
    include: batchInclude,
  });

  if (!existing) {
    throw new BatchServiceError("Not found", 404);
  }

  if (existing.status === "ready") {
    return {
      batch: serializeBatch(existing),
      alreadyReady: true,
      ordersUpdated: 0,
      notifiedOrderCount: 0,
    };
  }

  const blocked = markBatchReadyErrorForStatus(existing.status);
  if (blocked) {
    throw new BatchServiceError(blocked, 422);
  }

  const { batch, ordersUpdated } = await prisma.$transaction(async (tx) => {
    const updated = await tx.batch.updateMany({
      where: {
        id: batchId,
        status: { in: ["open", "closed"] },
      },
      data: {
        status: "ready",
        readyActualAt: now,
      },
    });

    if (updated.count === 0) {
      throw new BatchServiceError(
        "This batch can no longer be marked ready.",
        422,
      );
    }

    const orderUpdate = await tx.order.updateMany({
      where: { batchId, status: "ordered" },
      data: { status: "ready", readyAt: now },
    });

    const batchRow = await tx.batch.findUniqueOrThrow({
      where: { id: batchId },
      include: batchInclude,
    });

    return { batch: batchRow, ordersUpdated: orderUpdate.count };
  });

  const notify = await dispatchBatchReadyNotifications(batchId);

  return {
    batch: serializeBatch(batch),
    alreadyReady: false,
    ordersUpdated,
    notifiedOrderCount: notify.ordersNotified,
  };
}
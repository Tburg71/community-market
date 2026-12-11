import { prisma } from "@/lib/db";

import {
  dispatchBatchCancelNotifications,
  dispatchBatchPauseAuctionNotifications,
} from "./cancel-notifications";
import {
  cancelOpenAuctionsOnBatch,
  executeBatchCancelCascade,
} from "./cancel-cascade";
import { BatchServiceError } from "./service";
import { serializeBatch, type SerializedBatch } from "./serialize";
import {
  cancelBatchErrorForStatus,
  closeBatchEarlyErrorForStatus,
  pauseBatchErrorForStatus,
} from "./transitions";

const batchInclude = {
  product: { select: { id: true, name: true } },
  pickupLocation: {
    select: { id: true, label: true, city: true, postalCode: true, state: true },
  },
} as const;

export type PauseBatchResult = {
  batch: SerializedBatch;
  paused: boolean;
  auctionsCancelled: number;
  bidsLost: number;
};

export async function pauseProducerBatch(
  producerId: string,
  batchId: string,
  now: Date = new Date(),
): Promise<PauseBatchResult> {
  const existing = await prisma.batch.findFirst({
    where: { id: batchId, product: { producerId } },
    include: batchInclude,
  });

  if (!existing) {
    throw new BatchServiceError("Not found", 404);
  }

  const blocked = pauseBatchErrorForStatus(existing.status);
  if (blocked) {
    throw new BatchServiceError(blocked, 422);
  }

  if (existing.paused) {
    return {
      batch: serializeBatch(existing),
      paused: true,
      auctionsCancelled: 0,
      bidsLost: 0,
    };
  }

  const { batch, auctionsCancelled, bidsLost, bidRecipients } =
    await prisma.$transaction(async (tx) => {
      const auctionResult = await cancelOpenAuctionsOnBatch(tx, batchId, now);

      const updated = await tx.batch.update({
        where: { id: batchId },
        data: { paused: true },
        include: batchInclude,
      });

      return {
        batch: updated,
        auctionsCancelled: auctionResult.auctionsCancelled,
        bidsLost: auctionResult.bidsLost,
        bidRecipients: auctionResult.bidRecipients,
      };
    });

  await dispatchBatchPauseAuctionNotifications(
    batchId,
    bidsLost,
    bidRecipients,
  );

  return {
    batch: serializeBatch(batch),
    paused: true,
    auctionsCancelled,
    bidsLost,
  };
}

export type ResumeBatchResult = {
  batch: SerializedBatch;
  paused: boolean;
};

export async function resumeProducerBatch(
  producerId: string,
  batchId: string,
): Promise<ResumeBatchResult> {
  const existing = await prisma.batch.findFirst({
    where: { id: batchId, product: { producerId } },
    include: batchInclude,
  });

  if (!existing) {
    throw new BatchServiceError("Not found", 404);
  }

  const blocked = pauseBatchErrorForStatus(existing.status);
  if (blocked) {
    throw new BatchServiceError(blocked, 422);
  }

  if (!existing.paused) {
    return { batch: serializeBatch(existing), paused: false };
  }

  const batch = await prisma.batch.update({
    where: { id: batchId },
    data: { paused: false },
    include: batchInclude,
  });

  return { batch: serializeBatch(batch), paused: false };
}

export type CloseBatchEarlyResult = {
  batch: SerializedBatch;
  alreadyClosed: boolean;
};

export async function closeProducerBatchEarly(
  producerId: string,
  batchId: string,
  now: Date = new Date(),
): Promise<CloseBatchEarlyResult> {
  const existing = await prisma.batch.findFirst({
    where: { id: batchId, product: { producerId } },
    include: batchInclude,
  });

  if (!existing) {
    throw new BatchServiceError("Not found", 404);
  }

  if (existing.status === "closed" || existing.status === "ready") {
    return { batch: serializeBatch(existing), alreadyClosed: true };
  }

  const blocked = closeBatchEarlyErrorForStatus(
    existing.status,
    existing.closeAt,
    now,
  );
  if (blocked) {
    throw new BatchServiceError(blocked, 422);
  }

  const batch = await prisma.$transaction(async (tx) => {
    const count = await tx.batch.updateMany({
      where: { id: batchId, status: "open" },
      data: {
        status: "closed",
        closeAt: now,
      },
    });

    if (count.count === 0) {
      throw new BatchServiceError(
        "This batch can no longer be closed early.",
        422,
      );
    }

    return tx.batch.findUniqueOrThrow({
      where: { id: batchId },
      include: batchInclude,
    });
  });

  return { batch: serializeBatch(batch), alreadyClosed: false };
}

export type CancelBatchResult = {
  batch: SerializedBatch;
  alreadyCancelled: boolean;
  ordersCancelled: number;
  queueEntriesCancelled: number;
  auctionsCancelled: number;
  bidsLost: number;
  membersNotified: number;
};

type BatchWithInclude = NonNullable<
  Awaited<
    ReturnType<
      typeof prisma.batch.findFirst<{
        include: typeof batchInclude;
      }>
    >
  >
>;

async function cancelBatchRecord(
  existing: BatchWithInclude,
  now: Date,
): Promise<CancelBatchResult> {
  const batchId = existing.id;

  if (existing.status === "cancelled") {
    return {
      batch: serializeBatch(existing),
      alreadyCancelled: true,
      ordersCancelled: 0,
      queueEntriesCancelled: 0,
      auctionsCancelled: 0,
      bidsLost: 0,
      membersNotified: 0,
    };
  }

  const blocked = cancelBatchErrorForStatus(existing.status);
  if (blocked) {
    throw new BatchServiceError(blocked, 422);
  }

  const { batch, cascade } = await prisma.$transaction(async (tx) => {
    const counts = await executeBatchCancelCascade(tx, batchId, now);

    const count = await tx.batch.updateMany({
      where: {
        id: batchId,
        status: { in: ["scheduled", "open", "closed", "ready"] },
      },
      data: { status: "cancelled", paused: false },
    });

    if (count.count === 0) {
      throw new BatchServiceError(
        "This batch can no longer be cancelled.",
        422,
      );
    }

    const row = await tx.batch.findUniqueOrThrow({
      where: { id: batchId },
      include: batchInclude,
    });

    return { batch: row, cascade: counts };
  });

  const notify = await dispatchBatchCancelNotifications(
    batchId,
    batch.productId,
    cascade,
  );

  return {
    batch: serializeBatch(batch),
    alreadyCancelled: false,
    ordersCancelled: cascade.ordersCancelled,
    queueEntriesCancelled: cascade.queueEntriesCancelled,
    auctionsCancelled: cascade.auctionsCancelled,
    bidsLost: cascade.bidsLost,
    membersNotified: notify.memberIds.length,
  };
}

export async function cancelBatchById(
  batchId: string,
  now: Date = new Date(),
): Promise<CancelBatchResult> {
  const existing = await prisma.batch.findUnique({
    where: { id: batchId },
    include: batchInclude,
  });

  if (!existing) {
    throw new BatchServiceError("Not found", 404);
  }

  return cancelBatchRecord(existing, now);
}

export async function cancelProducerBatch(
  producerId: string,
  batchId: string,
  now: Date = new Date(),
): Promise<CancelBatchResult> {
  const existing = await prisma.batch.findFirst({
    where: { id: batchId, product: { producerId } },
    include: batchInclude,
  });

  if (!existing) {
    throw new BatchServiceError("Not found", 404);
  }

  return cancelBatchRecord(existing, now);
}
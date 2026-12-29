import type { Batch, Prisma, PrismaClient } from "@prisma/client";

import {
  canArchiveProducerBatch,
  canDeleteProducerBatch,
  type ProducerBatchRetentionInput,
} from "./producer-batch-retention";
import { isMtoOfferingBatch } from "./mto-slice";

type Db = PrismaClient | Prisma.TransactionClient;

export async function listSliceBatchIdsForOffering(
  db: Db,
  offeringBatchId: string,
): Promise<string[]> {
  const slices = await db.batch.findMany({
    where: { sourceOfferingBatchId: offeringBatchId },
    select: { id: true },
  });
  return slices.map((row) => row.id);
}

/** Batch ids that carry orders for producer order list filters. */
export async function resolveProducerOrderFilterBatchIds(
  db: Db,
  batch: Pick<Batch, "id" | "mode" | "sourceOfferingBatchId">,
): Promise<string[]> {
  if (isMtoOfferingBatch(batch)) {
    return listSliceBatchIdsForOffering(db, batch.id);
  }
  return [batch.id];
}

export async function countOrdersOnProducerBatchScope(
  db: Db,
  batch: Pick<Batch, "id" | "mode" | "sourceOfferingBatchId">,
  options?: { activeOnly?: boolean },
): Promise<number> {
  const batchIds = await resolveProducerOrderFilterBatchIds(db, batch);
  if (batchIds.length === 0) {
    return 0;
  }

  return db.order.count({
    where: {
      batchId: { in: batchIds },
      ...(options?.activeOnly ?
        { status: { in: ["ordered", "ready"] as const } }
      : {}),
    },
  });
}

export function canDeleteMtoOfferingWithSlices(
  offering: ProducerBatchRetentionInput,
  slices: ProducerBatchRetentionInput[],
): boolean {
  if (!canDeleteProducerBatch(offering)) {
    return false;
  }
  return slices.every(canDeleteProducerBatch);
}

export function canArchiveMtoOfferingWithSlices(
  offering: ProducerBatchRetentionInput,
  slices: ProducerBatchRetentionInput[],
): boolean {
  const totalOrderCount =
    offering.orderCount +
    slices.reduce((sum, slice) => sum + slice.orderCount, 0);
  return canArchiveProducerBatch({
    status: offering.status,
    orderCount: totalOrderCount,
    archivedAt: offering.archivedAt,
  });
}

export async function loadMtoOfferingSliceRetentionInputs(
  db: Db,
  offeringBatchId: string,
): Promise<ProducerBatchRetentionInput[]> {
  const slices = await db.batch.findMany({
    where: { sourceOfferingBatchId: offeringBatchId },
    select: {
      status: true,
      archivedAt: true,
      _count: { select: { orders: true } },
    },
  });
  return slices.map((slice) => ({
    status: slice.status,
    orderCount: slice._count.orders,
    archivedAt: slice.archivedAt,
  }));
}

export async function resolveProducerBatchRetentionForDetail(
  db: Db,
  batch: Pick<Batch, "id" | "mode" | "sourceOfferingBatchId" | "status"> & {
    archivedAt: Date | null;
    directOrderCount: number;
  },
): Promise<{ canDelete: boolean; canArchive: boolean; orderCount: number; activeOrderCount: number }> {
  const offeringRetention: ProducerBatchRetentionInput = {
    status: batch.status,
    orderCount: batch.directOrderCount,
    archivedAt: batch.archivedAt,
  };

  if (!isMtoOfferingBatch(batch)) {
    const activeOrderCount = await countOrdersOnProducerBatchScope(db, batch, {
      activeOnly: true,
    });
    return {
      orderCount: batch.directOrderCount,
      activeOrderCount,
      canDelete: canDeleteProducerBatch(offeringRetention),
      canArchive: canArchiveProducerBatch(offeringRetention),
    };
  }

  const sliceRetention = await loadMtoOfferingSliceRetentionInputs(db, batch.id);
  const orderCount = await countOrdersOnProducerBatchScope(db, batch);
  const activeOrderCount = await countOrdersOnProducerBatchScope(db, batch, {
    activeOnly: true,
  });

  return {
    orderCount,
    activeOrderCount,
    canDelete: canDeleteMtoOfferingWithSlices(offeringRetention, sliceRetention),
    canArchive: canArchiveMtoOfferingWithSlices(offeringRetention, sliceRetention),
  };
}
import type { BatchStatus } from "@prisma/client";
import type { Prisma } from "@prisma/client";

/** Batches hidden from producer list surfaces; row kept for orders and admin. */
export const producerVisibleBatchWhere = {
  archivedAt: null,
} satisfies Prisma.BatchWhereInput;

export type ProducerBatchRetentionInput = {
  status: BatchStatus;
  orderCount: number;
  archivedAt: Date | null;
};

const DELETE_ELIGIBLE_STATUSES: BatchStatus[] = ["scheduled", "open", "cancelled"];

const ARCHIVE_ELIGIBLE_STATUSES: BatchStatus[] = [
  "closed",
  "ready",
  "picked_up",
  "cancelled",
];

export function canDeleteProducerBatch(input: ProducerBatchRetentionInput): boolean {
  if (input.archivedAt != null) return false;
  if (input.orderCount > 0) return false;
  return DELETE_ELIGIBLE_STATUSES.includes(input.status);
}

export function canArchiveProducerBatch(input: ProducerBatchRetentionInput): boolean {
  if (input.archivedAt != null) return false;
  if (canDeleteProducerBatch(input)) return false;

  if (input.orderCount > 0) return true;
  return ARCHIVE_ELIGIBLE_STATUSES.includes(input.status);
}

export function allProducerBatchesDeletable(
  batches: ProducerBatchRetentionInput[],
): boolean {
  return batches.length > 0 && batches.every(canDeleteProducerBatch);
}

export function allProducerBatchesArchivable(
  batches: ProducerBatchRetentionInput[],
): boolean {
  return batches.length > 0 && batches.every(canArchiveProducerBatch);
}

export function countDeletableProducerBatches(
  batches: ProducerBatchRetentionInput[],
): number {
  return batches.filter(canDeleteProducerBatch).length;
}

export function countArchivableProducerBatches(
  batches: ProducerBatchRetentionInput[],
): number {
  return batches.filter(canArchiveProducerBatch).length;
}

/** Member browse / product detail: only non-archived batches are buyable or listed. */
export const memberListableBatchWhere = {
  archivedAt: null,
} satisfies Prisma.BatchWhereInput;

/** Hides MTO materialized slices; members buy via the offering row (UC-B-42). */
export const memberBuyableBatchWhere = {
  archivedAt: null,
  OR: [
    { mode: "batch" },
    {
      mode: "made_to_order",
      sourceOfferingBatchId: null,
    },
  ],
} satisfies Prisma.BatchWhereInput;
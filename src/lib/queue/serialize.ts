import type { QueueEntry } from "@prisma/client";

type QueueEntrySummarySource = {
  id: string;
  productId: string;
  batchId: string | null;
  quantity: number;
  position: number;
  targetDate: Date | null;
  status: QueueEntry["status"];
  joinedAt: Date;
};

export function serializeQueueEntrySummary(entry: QueueEntrySummarySource) {
  return {
    id: entry.id,
    ref: entry.id,
    productId: entry.productId,
    batchId: entry.batchId,
    quantity: entry.quantity,
    position: entry.position,
    targetDate: entry.targetDate?.toISOString().slice(0, 10) ?? null,
    status: entry.status,
    joinedAt: entry.joinedAt.toISOString(),
  };
}
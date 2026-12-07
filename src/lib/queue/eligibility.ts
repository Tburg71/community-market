import type { BatchMode, BatchStatus } from "@prisma/client";

import { isBatchAcceptingOrders } from "@/lib/batch/order-acceptance";

import {
  QUEUE_ORDER_DIRECTLY_MESSAGE,
  QUEUE_UNCAPPED_MTO_MESSAGE,
} from "./types";

export type QueueEligibilityBatch = {
  status: BatchStatus;
  mode: BatchMode;
  productionQuantity: number | null;
  availableQuantity: number | null;
  paused: boolean;
  closeAt: Date;
  openAt: Date;
};

export type QueueEligibilityResult =
  | { allowed: true }
  | { allowed: false; message: string; status: number };

export function evaluateQueueJoinEligibility(
  batches: QueueEligibilityBatch[],
  now: Date = new Date(),
): QueueEligibilityResult {
  for (const batch of batches) {
    if (batch.status !== "open" || batch.paused) {
      continue;
    }
    if (
      batch.mode === "made_to_order" &&
      batch.productionQuantity == null
    ) {
      return {
        allowed: false,
        message: QUEUE_UNCAPPED_MTO_MESSAGE,
        status: 422,
      };
    }

    const accepting = isBatchAcceptingOrders({
      status: batch.status,
      paused: batch.paused,
      closeAt: batch.closeAt,
      openAt: batch.openAt,
      now,
    });
    if (!accepting) {
      continue;
    }

    const hasStock =
      batch.mode === "made_to_order" && batch.availableQuantity == null
        ? true
        : (batch.availableQuantity ?? 0) > 0;

    if (hasStock) {
      return {
        allowed: false,
        message: QUEUE_ORDER_DIRECTLY_MESSAGE,
        status: 409,
      };
    }
  }

  return { allowed: true };
}

export function batchHasBuyableStock(
  batch: QueueEligibilityBatch,
  now: Date = new Date(),
): boolean {
  if (batch.status !== "open" || batch.paused) {
    return false;
  }
  if (
    batch.mode === "made_to_order" &&
    batch.productionQuantity == null
  ) {
    return isBatchAcceptingOrders({
      status: batch.status,
      paused: batch.paused,
      closeAt: batch.closeAt,
      openAt: batch.openAt,
      now,
    });
  }
  return (
    isBatchAcceptingOrders({
      status: batch.status,
      paused: batch.paused,
      closeAt: batch.closeAt,
      openAt: batch.openAt,
      now,
    }) && (batch.availableQuantity ?? 0) > 0
  );
}

export function productHasOpenBuyableBatch(
  batches: QueueEligibilityBatch[],
  now: Date = new Date(),
): boolean {
  return batches.some((b) => batchHasBuyableStock(b, now));
}

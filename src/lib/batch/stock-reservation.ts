import type { Batch, Prisma } from "@prisma/client";

import {
  batchAuctionStockReserveRejectionMessage,
  batchOrderAcceptanceFromLockedRow,
  batchOrderRejectionMessage,
  isBatchAcceptingOrders,
  isBatchEligibleForAuctionStockReserve,
} from "./order-acceptance";
import { lockCapacityPoolForUpdate } from "./capacity-pool";
import { BATCH_SOLD_OUT_MESSAGE } from "./types";

export class BatchStockError extends Error {
  readonly status: number;

  constructor(message: string, status = 409) {
    super(message);
    this.name = "BatchStockError";
    this.status = status;
  }
}

type LockedBatchRow = {
  id: string;
  creation_event_id: string;
  mode: Batch["mode"];
  status: Batch["status"];
  available_quantity: number | null;
  production_quantity: number | null;
  paused: boolean;
  close_ts: Date;
  open_ts: Date;
};

export async function lockBatchRowForUpdate(
  tx: Prisma.TransactionClient,
  batchId: string,
): Promise<LockedBatchRow | null> {
  const rows = await tx.$queryRaw<LockedBatchRow[]>`
    SELECT
      id,
      creation_event_id,
      mode::text as mode,
      status::text as status,
      available_quantity,
      production_quantity,
      paused,
      close_ts,
      open_ts
    FROM batch
    WHERE id = ${batchId}
    FOR UPDATE
  `;
  return rows[0] ?? null;
}

export type ReserveBatchStockOptions = {
  batchId: string;
  quantity: number;
  now?: Date;
};

/**
 * Reserves stock from a batch inside an existing transaction.
 * Used for order creation, queue promotion, and auction open (T3.1 foundation).
 */
export async function reserveBatchStock(
  tx: Prisma.TransactionClient,
  options: ReserveBatchStockOptions,
): Promise<void> {
  const { batchId, quantity, now = new Date() } = options;

  if (!Number.isInteger(quantity) || quantity < 1) {
    throw new BatchStockError("Quantity must be at least 1", 422);
  }

  const row = await lockBatchRowForUpdate(tx, batchId);
  if (!row) {
    throw new BatchStockError("Batch not found", 404);
  }

  let committed = false;
  const releaseOptionalTestLock = () => {
    const maybeRelease = (
      tx as { __releaseBatchRowLock?: () => void }
    ).__releaseBatchRowLock;
    maybeRelease?.();
  };

  try {
    const acceptance = batchOrderAcceptanceFromLockedRow({
      status: row.status,
      paused: row.paused,
      close_ts: row.close_ts,
      open_ts: row.open_ts,
      now,
    });
    if (!isBatchAcceptingOrders(acceptance)) {
      const message =
        batchOrderRejectionMessage(acceptance) ??
        "This batch is not accepting orders.";
      throw new BatchStockError(message, 409);
    }

    if (row.mode === "made_to_order") {
      committed = true;
      return;
    }

    const pool = await lockCapacityPoolForUpdate(tx, row.creation_event_id);
    if (pool) {
      const available = pool.available_quantity ?? 0;
      if (quantity > available) {
        throw new BatchStockError(BATCH_SOLD_OUT_MESSAGE, 409);
      }
      await tx.batchCapacityPool.update({
        where: { creationEventId: row.creation_event_id },
        data: { availableQuantity: available - quantity },
      });
      committed = true;
      return;
    }

    const available = row.available_quantity ?? 0;
    if (quantity > available) {
      throw new BatchStockError(BATCH_SOLD_OUT_MESSAGE, 409);
    }

    const nextAvailable = available - quantity;
    await tx.batch.update({
      where: { id: batchId },
      data: { availableQuantity: nextAvailable },
    });
    committed = true;
  } finally {
    if (!committed) {
      releaseOptionalTestLock();
    }
  }
}

/**
 * Reserves stock when a producer opens a bid lot. Allows scheduled batches
 * before the order window opens; still row-locks and enforces quantity caps.
 */
export async function reserveBatchStockForAuctionOpen(
  tx: Prisma.TransactionClient,
  options: ReserveBatchStockOptions,
): Promise<void> {
  const { batchId, quantity, now = new Date() } = options;

  if (!Number.isInteger(quantity) || quantity < 1) {
    throw new BatchStockError("Quantity must be at least 1", 422);
  }

  const row = await lockBatchRowForUpdate(tx, batchId);
  if (!row) {
    throw new BatchStockError("Batch not found", 404);
  }

  let committed = false;
  const releaseOptionalTestLock = () => {
    const maybeRelease = (
      tx as { __releaseBatchRowLock?: () => void }
    ).__releaseBatchRowLock;
    maybeRelease?.();
  };

  try {
    const acceptance = batchOrderAcceptanceFromLockedRow({
      status: row.status,
      paused: row.paused,
      close_ts: row.close_ts,
      open_ts: row.open_ts,
      now,
    });
    if (!isBatchEligibleForAuctionStockReserve(acceptance)) {
      const message =
        batchAuctionStockReserveRejectionMessage(acceptance) ??
        "This batch cannot accept a bid right now.";
      throw new BatchStockError(message, 409);
    }

    if (row.mode === "made_to_order") {
      committed = true;
      return;
    }

    const pool = await lockCapacityPoolForUpdate(tx, row.creation_event_id);
    if (pool) {
      const available = pool.available_quantity ?? 0;
      if (quantity > available) {
        throw new BatchStockError(BATCH_SOLD_OUT_MESSAGE, 409);
      }
      await tx.batchCapacityPool.update({
        where: { creationEventId: row.creation_event_id },
        data: { availableQuantity: available - quantity },
      });
      committed = true;
      return;
    }

    const available = row.available_quantity ?? 0;
    if (quantity > available) {
      throw new BatchStockError(BATCH_SOLD_OUT_MESSAGE, 409);
    }

    const nextAvailable = available - quantity;
    await tx.batch.update({
      where: { id: batchId },
      data: { availableQuantity: nextAvailable },
    });
    committed = true;
  } finally {
    if (!committed) {
      releaseOptionalTestLock();
    }
  }
}

export async function releaseBatchStock(
  tx: Prisma.TransactionClient,
  batchId: string,
  quantity: number,
): Promise<void> {
  if (!Number.isInteger(quantity) || quantity < 1) {
    return;
  }

  const row = await lockBatchRowForUpdate(tx, batchId);
  if (!row) return;

  if (row.mode === "made_to_order") {
    return;
  }

  const pool = await lockCapacityPoolForUpdate(tx, row.creation_event_id);
  if (pool) {
    const cap = pool.production_quantity;
    const current = pool.available_quantity ?? 0;
    let next = current + quantity;
    if (cap != null && next > cap) {
      next = cap;
    }
    await tx.batchCapacityPool.update({
      where: { creationEventId: row.creation_event_id },
      data: { availableQuantity: next },
    });
    return;
  }

  const cap = row.production_quantity;
  const current = row.available_quantity ?? 0;
  let next = current + quantity;
  if (cap != null && next > cap) {
    next = cap;
  }

  await tx.batch.update({
    where: { id: batchId },
    data: { availableQuantity: next },
  });
}
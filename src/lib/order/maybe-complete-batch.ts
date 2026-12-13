import type { Prisma } from "@prisma/client";

import { pickupWindowStart } from "@/lib/member/browse-catalog";

export const BATCH_PICKUP_WINDOW_NOT_STARTED_MESSAGE =
  "The pickup window hasn't started yet.";

export class BatchCompletionError extends Error {
  readonly status: number;

  constructor(message: string, status = 422) {
    super(message);
    this.name = "BatchCompletionError";
    this.status = status;
  }
}

/** True when batch picked_up is allowed at `now` (missing/invalid window → allow). */
export function batchPickupWindowHasStarted(
  effectivePickupWindow: unknown,
  now: Date,
): boolean {
  const start = pickupWindowStart(effectivePickupWindow);
  if (!start) {
    return true;
  }
  return now.getTime() >= start.getTime();
}

export function assertBatchPickupWindowForPickedUp(
  effectivePickupWindow: unknown,
  now: Date,
): void {
  if (!batchPickupWindowHasStarted(effectivePickupWindow, now)) {
    throw new BatchCompletionError(BATCH_PICKUP_WINDOW_NOT_STARTED_MESSAGE, 422);
  }
}

/** When every order on a ready batch is terminal, move batch to picked_up. */
export async function maybeMarkBatchPickedUp(
  tx: Prisma.TransactionClient,
  batchId: string,
  now: Date,
): Promise<boolean> {
  const batch = await tx.batch.findUnique({
    where: { id: batchId },
    select: { id: true, status: true, effectivePickupWindow: true },
  });
  if (!batch || batch.status !== "ready") {
    return false;
  }

  if (!batchPickupWindowHasStarted(batch.effectivePickupWindow, now)) {
    return false;
  }

  const incomplete = await tx.order.count({
    where: {
      batchId,
      status: { in: ["ordered", "ready"] },
    },
  });
  if (incomplete > 0) {
    return false;
  }

  const hasOrders = await tx.order.count({ where: { batchId } });
  if (hasOrders === 0) {
    return false;
  }

  await tx.batch.update({
    where: { id: batchId },
    data: { status: "picked_up", pickedUpAt: now },
  });
  return true;
}
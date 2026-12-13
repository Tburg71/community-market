import { isBatchAcceptingOrders } from "@/lib/batch/order-acceptance";
import { prisma } from "@/lib/db";

import { evaluateQueueJoinEligibility } from "./eligibility";
import { QueueServiceError } from "./errors";
import {
  parseTargetDateYmd,
  pickupCalendarDateFromBatchWindow,
  targetDatesEqual,
} from "./pickup-date";
import { assignNextQueuePosition } from "./position";
import { dispatchQueueJoinedNotification } from "./notifications";
import { serializeQueueEntrySummary } from "./serialize";
import { QUEUE_ALREADY_ACTIVE_MESSAGE } from "./types";
import type { JoinQueueBody } from "./validation";

export async function resolveTargetBatchId(
  productId: string,
  targetDateYmd: string | null | undefined,
): Promise<string | null> {
  if (!targetDateYmd) return null;

  const batches = await prisma.batch.findMany({
    where: {
      productId,
      status: { in: ["open", "scheduled"] },
      paused: false,
    },
    select: {
      id: true,
      status: true,
      openAt: true,
      closeAt: true,
      paused: true,
      effectivePickupWindow: true,
      pickupLocation: { select: { state: true } },
    },
  });

  const now = new Date();
  for (const batch of batches) {
    const pickupDate = pickupCalendarDateFromBatchWindow(
      batch.effectivePickupWindow,
      batch.pickupLocation.state,
    );
    if (pickupDate !== targetDateYmd) continue;
    if (
      batch.status === "open" &&
      !isBatchAcceptingOrders({
        status: batch.status,
        paused: batch.paused,
        closeAt: batch.closeAt,
        openAt: batch.openAt,
        now,
      })
    ) {
      continue;
    }
    return batch.id;
  }
  return null;
}

export async function joinProductQueue(memberId: string, body: JoinQueueBody) {
  const now = new Date();

  const product = await prisma.product.findFirst({
    where: { id: body.productId, status: "active" },
    select: {
      id: true,
      name: true,
      batches: {
        where: { status: "open", paused: false },
        select: {
          id: true,
          status: true,
          mode: true,
          productionQuantity: true,
          availableQuantity: true,
          paused: true,
          closeAt: true,
          openAt: true,
        },
      },
    },
  });

  if (!product) {
    throw new QueueServiceError("Product not found", 404);
  }

  const eligibility = evaluateQueueJoinEligibility(product.batches, now);
  if (!eligibility.allowed) {
    throw new QueueServiceError(eligibility.message, eligibility.status);
  }

  const existing = await prisma.queueEntry.findFirst({
    where: {
      memberId,
      productId: product.id,
      status: { in: ["waiting", "notified"] },
    },
    select: {
      id: true,
      position: true,
      quantity: true,
      targetDate: true,
      status: true,
      joinedAt: true,
      productId: true,
      batchId: true,
    },
  });
  if (existing) {
    throw new QueueServiceError(QUEUE_ALREADY_ACTIVE_MESSAGE, 409, {
      entry: serializeQueueEntrySummary(existing),
    });
  }

  const targetDate =
    body.targetDate != null && body.targetDate !== ""
      ? parseTargetDateYmd(body.targetDate)
      : null;

  const targetBatchId = await resolveTargetBatchId(
    product.id,
    body.targetDate ?? null,
  );

  const created = await prisma.$transaction(async (tx) => {
    const duplicate = await tx.queueEntry.findFirst({
      where: {
        memberId,
        productId: product.id,
        status: { in: ["waiting", "notified"] },
      },
    });
    if (duplicate) {
      throw new QueueServiceError(QUEUE_ALREADY_ACTIVE_MESSAGE, 409);
    }

    const position = await assignNextQueuePosition(tx, product.id);

    const entry = await tx.queueEntry.create({
      data: {
        memberId,
        productId: product.id,
        batchId: targetBatchId,
        quantity: body.quantity,
        position,
        targetDate,
        status: "waiting",
      },
    });

    return entry;
  });

  await dispatchQueueJoinedNotification({
    memberId,
    productName: product.name,
    position: created.position,
    queueEntryId: created.id,
  });

  return serializeQueueEntrySummary(created);
}

/** Exported for tests — compare stored target to batch pickup calendar date. */
export function queueEntryMatchesBatchPickupDate(
  targetDate: Date | null,
  effectivePickupWindow: unknown,
  usState: string,
): boolean {
  const pickupYmd = pickupCalendarDateFromBatchWindow(
    effectivePickupWindow,
    usState,
  );
  return targetDatesEqual(targetDate, pickupYmd);
}
import type { Prisma, QueueEntry } from "@prisma/client";

import { lockCapacityPoolForUpdate } from "@/lib/batch/capacity-pool";
import {
  BatchStockError,
  lockBatchRowForUpdate,
  reserveBatchStock,
} from "@/lib/batch/stock-reservation";
import { prisma } from "@/lib/db";
import { readBuyNowPriceCents } from "@/lib/member/browse-catalog";
import { buildPickupLocationSnapshot } from "@/lib/order/pickup-snapshot";

import { queueEntryMatchesBatchPickupDate } from "./join";
import { dispatchQueuePromotedNotification } from "./notifications";

export type QueuePromotionRunResult = {
  promoted: number;
  skipped: number;
};

type WaitingEntry = Pick<
  QueueEntry,
  "id" | "memberId" | "quantity" | "position" | "targetDate"
>;

export function sortEntriesForPromotion(
  entries: WaitingEntry[],
  batchPickupMatches: (entry: WaitingEntry) => boolean,
): WaitingEntry[] {
  const targeted: WaitingEntry[] = [];
  const general: WaitingEntry[] = [];

  for (const entry of entries) {
    if (entry.targetDate != null && batchPickupMatches(entry)) {
      targeted.push(entry);
    } else if (entry.targetDate == null) {
      general.push(entry);
    }
  }

  targeted.sort((a, b) => a.position - b.position);
  general.sort((a, b) => a.position - b.position);
  return [...targeted, ...general];
}

async function createQueuePromotedOrder(
  tx: Prisma.TransactionClient,
  input: {
    entry: WaitingEntry;
    batchId: string;
    producerId: string;
    productId: string;
    unitPriceCents: number;
    pickupSnapshot: Prisma.InputJsonValue;
    now: Date;
  },
): Promise<string> {
  await reserveBatchStock(tx, {
    batchId: input.batchId,
    quantity: input.entry.quantity,
    now: input.now,
  });

  const order = await tx.order.create({
    data: {
      memberId: input.entry.memberId,
      producerId: input.producerId,
      batchId: input.batchId,
      paymentPreference: "either",
      memberNote: null,
      saleChannel: "queue",
      fulfillmentMethod: "pickup",
      pickupLocationSnapshot: input.pickupSnapshot,
      deliveryFeeCents: null,
    },
  });

  await tx.orderItem.create({
    data: {
      orderId: order.id,
      productId: input.productId,
      quantity: input.entry.quantity,
      unitPriceCents: input.unitPriceCents,
    },
  });

  await tx.queueEntry.update({
    where: { id: input.entry.id },
    data: {
      status: "fulfilled",
      batchId: input.batchId,
      notifiedAt: input.now,
    },
  });

  return order.id;
}

export async function promoteQueueEntriesForBatch(
  batchId: string,
  options?: { now?: Date },
): Promise<QueuePromotionRunResult> {
  const now = options?.now ?? new Date();

  const batch = await prisma.batch.findUnique({
    where: { id: batchId },
    include: {
      product: {
        include: {
          channels: true,
          producer: { select: { id: true, displayName: true } },
        },
      },
      pickupLocation: true,
    },
  });

  if (!batch || batch.status !== "open" || batch.paused) {
    return { promoted: 0, skipped: 0 };
  }

  if (batch.mode === "made_to_order" && batch.productionQuantity == null) {
    return { promoted: 0, skipped: 0 };
  }

  const usState = batch.pickupLocation.state;
  const unitPriceCents = readBuyNowPriceCents(batch.product.channels);
  if (unitPriceCents == null) {
    return { promoted: 0, skipped: 0 };
  }

  const pickupSnapshot = buildPickupLocationSnapshot(
    batch.pickupLocation,
    batch,
  ) as Prisma.InputJsonValue;

  const waiting = await prisma.queueEntry.findMany({
    where: { productId: batch.productId, status: "waiting" },
    select: {
      id: true,
      memberId: true,
      quantity: true,
      position: true,
      targetDate: true,
    },
  });

  const ordered = sortEntriesForPromotion(waiting, (entry) =>
    queueEntryMatchesBatchPickupDate(
      entry.targetDate,
      batch.effectivePickupWindow,
      usState,
    ),
  );

  let promoted = 0;
  let skipped = 0;
  const notifications: Array<{
    memberId: string;
    orderId: string;
  }> = [];

  for (const entry of ordered) {
    try {
      const orderId = await prisma.$transaction(async (tx) => {
        const stillWaiting = await tx.queueEntry.findFirst({
          where: { id: entry.id, status: "waiting" },
          select: { id: true },
        });
        if (!stillWaiting) {
          return null;
        }

        const row = await lockBatchRowForUpdate(tx, batchId);
        if (!row) {
          return null;
        }

        if (row.mode === "made_to_order" && row.available_quantity == null) {
          return await createQueuePromotedOrder(tx, {
            entry,
            batchId,
            producerId: batch.product.producer.id,
            productId: batch.productId,
            unitPriceCents,
            pickupSnapshot,
            now,
          });
        }

        const pool = await lockCapacityPoolForUpdate(tx, row.creation_event_id);
        const available =
          pool?.available_quantity ?? row.available_quantity ?? 0;
        if (entry.quantity > available) {
          throw new BatchStockError("insufficient", 409);
        }

        return await createQueuePromotedOrder(tx, {
          entry,
          batchId,
          producerId: batch.product.producer.id,
          productId: batch.productId,
          unitPriceCents,
          pickupSnapshot,
          now,
        });
      });

      if (orderId) {
        promoted += 1;
        notifications.push({ memberId: entry.memberId, orderId });
      } else {
        skipped += 1;
      }
    } catch (error) {
      if (error instanceof BatchStockError) {
        skipped += 1;
        continue;
      }
      throw error;
    }
  }

  for (const note of notifications) {
    await dispatchQueuePromotedNotification({
      memberId: note.memberId,
      productName: batch.product.name,
      producerName: batch.product.producer.displayName,
      readyAt: batch.readyAt,
      orderId: note.orderId,
    });
  }

  return { promoted, skipped };
}
import { prisma } from "@/lib/db";

import { dispatchOrderPickedUpTrustPrompts } from "./trust-sms-notifications";
import { maybeMarkBatchPickedUp } from "./maybe-complete-batch";

const MS_PER_DAY = 24 * 60 * 60 * 1000;

export type OrderAutoConfirmRunResult = {
  confirmed: number;
  skipped: number;
};

export type OrderAutoConfirmOptions = {
  now?: Date;
  orderIds?: string[];
};

async function loadOrderAutoConfirmDays(): Promise<number> {
  const config = await prisma.systemConfig.findUnique({
    where: { id: 1 },
    select: { orderAutoConfirmDays: true },
  });
  return config?.orderAutoConfirmDays ?? 7;
}

export async function runOrderAutoConfirmJob(
  options?: OrderAutoConfirmOptions,
): Promise<OrderAutoConfirmRunResult> {
  const now = options?.now ?? new Date();
  const days = await loadOrderAutoConfirmDays();
  const cutoff = new Date(now.getTime() - days * MS_PER_DAY);

  const eligible = await prisma.order.findMany({
    where: {
      status: "ready",
      ...(options?.orderIds?.length ? { id: { in: options.orderIds } } : {}),
      batch: {
        status: "ready",
        readyActualAt: { lte: cutoff, not: null },
      },
    },
    select: { id: true, batchId: true },
    orderBy: { id: "asc" },
  });

  let confirmed = 0;
  let skipped = 0;

  for (const row of eligible) {
    let didConfirm = false;
    await prisma.$transaction(async (tx) => {
      const updated = await tx.order.updateMany({
        where: { id: row.id, status: "ready" },
        data: {
          status: "picked_up",
          pickedUpAt: now,
          pickedUpSource: "auto",
        },
      });

      if (updated.count === 0) {
        return;
      }

      didConfirm = true;
      if (row.batchId) {
        await maybeMarkBatchPickedUp(tx, row.batchId, now);
      }
    });

    if (didConfirm) {
      void dispatchOrderPickedUpTrustPrompts({ orderId: row.id }).catch(
        (error) => {
          console.error("trust rating SMS failed", error);
        },
      );
      confirmed += 1;
    } else {
      skipped += 1;
    }
  }

  return { confirmed, skipped };
}
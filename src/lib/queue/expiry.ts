import { prisma } from "@/lib/db";
import { formatAvailabilityDate } from "@/lib/member/browse-catalog";

import { queueEntryMatchesBatchPickupDate } from "./join";
import { dispatchQueueExpiredNotification } from "./notifications";

const THIRTY_DAYS_MS = 30 * 24 * 60 * 60 * 1000;

export type QueueExpiryRunResult = {
  expired: number;
};

export async function runQueueExpiryJob(options?: {
  now?: Date;
}): Promise<QueueExpiryRunResult> {
  const now = options?.now ?? new Date();
  const cutoff = new Date(now.getTime() - THIRTY_DAYS_MS);

  const candidates = await prisma.queueEntry.findMany({
    where: {
      status: "waiting",
      targetDate: { not: null },
      joinedAt: { lte: cutoff },
    },
    include: {
      product: { select: { id: true, name: true } },
    },
  });

  if (candidates.length === 0) {
    return { expired: 0 };
  }

  const productIds = [...new Set(candidates.map((c) => c.productId))];
  const batches = await prisma.batch.findMany({
    where: { productId: { in: productIds } },
    select: {
      productId: true,
      effectivePickupWindow: true,
      pickupLocation: { select: { state: true } },
    },
  });

  const batchesByProduct = new Map<string, typeof batches>();
  for (const batch of batches) {
    const list = batchesByProduct.get(batch.productId) ?? [];
    list.push(batch);
    batchesByProduct.set(batch.productId, list);
  }

  let expired = 0;

  for (const entry of candidates) {
    const productBatches = batchesByProduct.get(entry.productId) ?? [];
    const hasMatchingBatch = productBatches.some((batch) =>
      queueEntryMatchesBatchPickupDate(
        entry.targetDate,
        batch.effectivePickupWindow,
        batch.pickupLocation.state,
      ),
    );

    if (hasMatchingBatch) {
      continue;
    }

    await prisma.queueEntry.update({
      where: { id: entry.id },
      data: { status: "expired" },
    });
    expired += 1;

    const targetLabel = entry.targetDate
      ? formatAvailabilityDate(entry.targetDate)
      : "your date";

    await dispatchQueueExpiredNotification({
      memberId: entry.memberId,
      productName: entry.product.name,
      targetDateLabel: targetLabel,
    });
  }

  return { expired };
}
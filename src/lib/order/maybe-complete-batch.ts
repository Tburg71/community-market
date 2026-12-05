import type { Prisma } from "@prisma/client";

/** When every order on a ready batch is terminal, move batch to picked_up. */
export async function maybeMarkBatchPickedUp(
  tx: Prisma.TransactionClient,
  batchId: string,
  now: Date,
): Promise<boolean> {
  const batch = await tx.batch.findUnique({
    where: { id: batchId },
    select: { id: true, status: true },
  });
  if (!batch || batch.status !== "ready") {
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
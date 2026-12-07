import { prisma } from "@/lib/db";

export async function countWaitingQueueEntriesForProduct(
  productId: string,
): Promise<number> {
  return prisma.queueEntry.count({
    where: {
      productId,
      status: { in: ["waiting", "notified"] },
    },
  });
}

export async function loadProducerProductQueueEntries(
  producerId: string,
  productId: string,
) {
  const product = await prisma.product.findFirst({
    where: { id: productId, producerId },
    select: { id: true, name: true },
  });
  if (!product) {
    return null;
  }

  const entries = await prisma.queueEntry.findMany({
    where: {
      productId,
      status: { in: ["waiting", "notified"] },
    },
    orderBy: { position: "asc" },
    include: {
      member: { select: { displayName: true } },
    },
  });

  return { product, entries };
}
import type { Prisma } from "@prisma/client";

/**
 * Buy-now and trade are blocked while an open auction on the batch has active bids (§5.4).
 */
export async function batchHasActiveBids(
  db: Pick<Prisma.TransactionClient, "auction" | "bid">,
  batchId: string,
): Promise<boolean> {
  const openAuctions = await db.auction.findMany({
    where: { batchId, status: "open" },
    select: { id: true },
  });
  if (openAuctions.length === 0) return false;

  const count = await db.bid.count({
    where: {
      auctionId: { in: openAuctions.map((row) => row.id) },
      status: "active",
    },
  });
  return count > 0;
}
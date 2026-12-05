import { prisma } from "@/lib/db";

/** Returns batch ids that have an open auction with at least one active bid. */
export async function batchIdsWithActiveBids(
  batchIds: string[],
): Promise<Set<string>> {
  if (batchIds.length === 0) return new Set();

  const auctions = await prisma.auction.findMany({
    where: { batchId: { in: batchIds }, status: "open" },
    select: { id: true, batchId: true },
  });
  if (auctions.length === 0) return new Set();

  const bids = await prisma.bid.groupBy({
    by: ["auctionId"],
    where: {
      auctionId: { in: auctions.map((a) => a.id) },
      status: "active",
    },
    _count: { _all: true },
  });

  const auctionIdsWithBids = new Set(
    bids.filter((row) => row._count._all > 0).map((row) => row.auctionId),
  );

  const result = new Set<string>();
  for (const auction of auctions) {
    if (auctionIdsWithBids.has(auction.id)) {
      result.add(auction.batchId);
    }
  }
  return result;
}
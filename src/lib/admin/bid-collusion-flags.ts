import type { OrderStatus } from "@prisma/client";

import { prisma } from "@/lib/db";

export type BidCollusionCandidate = {
  dedupeKey: string;
  memberId: string;
  producerId: string;
  winCount: number;
  badOrderCount: number;
};

function isNeverPickedUpOrder(status: OrderStatus): boolean {
  return status === "ordered" || status === "ready";
}

export function bidCollusionDedupeKey(memberId: string, producerId: string): string {
  return `bid_collusion:${memberId}:${producerId}`;
}

/** UC-S-16 / §5.16 — bidder–producer pairs that meet collusion thresholds. */
export async function findBidCollusionCandidates(
  winsThreshold = 3,
  badOrderThreshold = 2,
): Promise<BidCollusionCandidate[]> {
  const wonBids = await prisma.bid.findMany({
    where: { status: "won" },
    select: {
      memberId: true,
      ordersWon: {
        select: {
          status: true,
          producerId: true,
        },
      },
    },
  });

  const pairBadOrders = new Map<string, number>();
  const pairWins = new Map<string, number>();
  const pairMembers = new Map<string, string>();
  const pairProducers = new Map<string, string>();

  for (const bid of wonBids) {
    for (const order of bid.ordersWon) {
      const key = `${bid.memberId}:${order.producerId}`;
      pairMembers.set(key, bid.memberId);
      pairProducers.set(key, order.producerId);
      pairWins.set(key, (pairWins.get(key) ?? 0) + 1);
      if (
        order.status === "cancelled" ||
        isNeverPickedUpOrder(order.status)
      ) {
        pairBadOrders.set(key, (pairBadOrders.get(key) ?? 0) + 1);
      }
    }
  }

  const candidates: BidCollusionCandidate[] = [];
  for (const [key, wins] of pairWins) {
    if (wins < winsThreshold) continue;
    const bad = pairBadOrders.get(key) ?? 0;
    if (bad < badOrderThreshold) continue;
    const memberId = pairMembers.get(key);
    const producerId = pairProducers.get(key);
    if (!memberId || !producerId) continue;
    candidates.push({
      dedupeKey: bidCollusionDedupeKey(memberId, producerId),
      memberId,
      producerId,
      winCount: wins,
      badOrderCount: bad,
    });
  }
  return candidates;
}

export async function countBidCollusionFlagPairs(
  winsThreshold = 3,
  badOrderThreshold = 2,
): Promise<number> {
  const candidates = await findBidCollusionCandidates(
    winsThreshold,
    badOrderThreshold,
  );
  return candidates.length;
}
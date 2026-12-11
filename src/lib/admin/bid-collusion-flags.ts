import type { OrderStatus } from "@prisma/client";

import { prisma } from "@/lib/db";

function isNeverPickedUpOrder(status: OrderStatus): boolean {
  return status === "ordered" || status === "ready";
}

/** UC-S-16 / §5.16 — bidder–producer pairs flagged for triage (computed on read until T8.7 persists flags). */
export async function countBidCollusionFlagPairs(
  winsThreshold = 3,
  badOrderThreshold = 2,
): Promise<number> {
  const wonBids = await prisma.bid.findMany({
    where: { status: "won" },
    select: {
      id: true,
      memberId: true,
      ordersWon: {
        select: {
          id: true,
          status: true,
          producerId: true,
        },
      },
    },
  });

  const pairBadOrders = new Map<string, number>();
  const pairWins = new Map<string, number>();

  for (const bid of wonBids) {
    for (const order of bid.ordersWon) {
      const key = `${bid.memberId}:${order.producerId}`;
      pairWins.set(key, (pairWins.get(key) ?? 0) + 1);
      if (
        order.status === "cancelled" ||
        isNeverPickedUpOrder(order.status)
      ) {
        pairBadOrders.set(key, (pairBadOrders.get(key) ?? 0) + 1);
      }
    }
  }

  let flags = 0;
  for (const [key, wins] of pairWins) {
    if (wins < winsThreshold) continue;
    const bad = pairBadOrders.get(key) ?? 0;
    if (bad >= badOrderThreshold) {
      flags += 1;
    }
  }
  return flags;
}
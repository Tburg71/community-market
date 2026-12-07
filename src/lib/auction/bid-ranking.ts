import type { BidStatus } from "@prisma/client";

export type RankedBidRow = {
  id: string;
  memberId: string;
  amountCents: number;
  placedAt: Date;
  status: BidStatus;
};

/** Highest qualifying active bid (tie-break: earliest placed). */
export function pickHighestActiveBid(
  bids: RankedBidRow[],
): RankedBidRow | null {
  const active = bids.filter((row) => row.status === "active");
  if (active.length === 0) {
    return null;
  }
  return [...active].sort(compareBidsDesc)[0] ?? null;
}

/** Next provisional candidate after the current winner lapses (still-active only). */
export function pickNextActiveBidAfter(
  bids: RankedBidRow[],
  excludeBidId: string,
): RankedBidRow | null {
  const active = bids.filter(
    (row) => row.status === "active" && row.id !== excludeBidId,
  );
  if (active.length === 0) {
    return null;
  }
  return [...active].sort(compareBidsDesc)[0] ?? null;
}

export function meetsReserve(
  amountCents: number,
  reserveCents: number | null,
): boolean {
  if (reserveCents == null) {
    return true;
  }
  return amountCents >= reserveCents;
}

function compareBidsDesc(a: RankedBidRow, b: RankedBidRow): number {
  if (b.amountCents !== a.amountCents) {
    return b.amountCents - a.amountCents;
  }
  return a.placedAt.getTime() - b.placedAt.getTime();
}
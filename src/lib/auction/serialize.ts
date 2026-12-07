import type { Auction, Bid, Person } from "@prisma/client";

/** Producer-only auction DTO (P21, `/api/auctions*`). Not used on member bid/product surfaces. */

export type SerializedProducerBidRow = {
  id: string;
  rank: number;
  amountCents: number;
  amountLabel: string;
  placedAt: string;
  status: Bid["status"];
  memberId: string;
  displayName: string;
};

export type ProducerBidSerializeInput = Pick<
  Bid,
  "id" | "amountCents" | "placedAt" | "status" | "memberId"
> & {
  member: Pick<Person, "displayName"> | null;
};

const BIDDER_PLACEHOLDER_NAME = "Member";

function bidderDisplayName(member: Pick<Person, "displayName"> | null): string {
  const trimmed = member?.displayName?.trim();
  return trimmed && trimmed.length > 0 ? trimmed : BIDDER_PLACEHOLDER_NAME;
}

export type SerializedProducerAuction = {
  id: string;
  batchId: string;
  quantity: number;
  reserveCents: number | null;
  reserveLabel: string | null;
  startsAt: string;
  endsAt: string;
  confirmWindowHours: number;
  status: Auction["status"];
  closedAt: string | null;
  currentHighCents: number | null;
  currentHighLabel: string | null;
  reserveMet: boolean | null;
  bids: SerializedProducerBidRow[];
};

function formatMoney(cents: number): string {
  return `$${(cents / 100).toFixed(2)}`;
}

export function serializeProducerAuctionWithBids(
  auction: Auction,
  bids: ProducerBidSerializeInput[],
): SerializedProducerAuction {
  const sorted = [...bids].sort((a, b) => {
    if (b.amountCents !== a.amountCents) {
      return b.amountCents - a.amountCents;
    }
    return b.placedAt.getTime() - a.placedAt.getTime();
  });

  const activeBids = sorted.filter(
    (row) => row.status === "active" || row.status === "provisional",
  );
  const high = activeBids[0] ?? sorted[0] ?? null;
  const reserveCents = auction.reserveCents;

  const reserveMet =
    reserveCents == null
      ? high
        ? true
        : null
      : high
        ? high.amountCents >= reserveCents
        : false;

  return {
    id: auction.id,
    batchId: auction.batchId,
    quantity: auction.quantity,
    reserveCents,
    reserveLabel: reserveCents == null ? null : formatMoney(reserveCents),
    startsAt: auction.startsAt.toISOString(),
    endsAt: auction.endsAt.toISOString(),
    confirmWindowHours: auction.confirmWindowHours,
    status: auction.status,
    closedAt: auction.closedAt?.toISOString() ?? null,
    currentHighCents: high?.amountCents ?? null,
    currentHighLabel: high ? formatMoney(high.amountCents) : null,
    reserveMet,
    bids: sorted.map((row, index) => ({
      id: row.id,
      rank: index + 1,
      amountCents: row.amountCents,
      amountLabel: formatMoney(row.amountCents),
      placedAt: row.placedAt.toISOString(),
      status: row.status,
      memberId: row.memberId,
      displayName: bidderDisplayName(row.member),
    })),
  };
}
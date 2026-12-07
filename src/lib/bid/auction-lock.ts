import type { AuctionStatus, Prisma } from "@prisma/client";

export type LockedAuctionRow = {
  id: string;
  batch_id: string;
  status: AuctionStatus;
  ends_ts: Date;
  reserve_cents: number | null;
};

export type LockedAuctionLifecycleRow = LockedAuctionRow & {
  quantity: number;
  confirm_window_hours: number;
  closed_ts: Date | null;
  winning_bid_id: string | null;
};

export async function lockAuctionRowForUpdate(
  tx: Prisma.TransactionClient,
  auctionId: string,
): Promise<LockedAuctionRow | null> {
  const rows = await tx.$queryRaw<LockedAuctionRow[]>`
  SELECT
    id,
    batch_id,
    status::text as status,
    ends_ts,
    reserve_cents
  FROM auction
  WHERE id = ${auctionId}
  FOR UPDATE
`;
  return rows[0] ?? null;
}

export async function lockAuctionLifecycleRowForUpdate(
  tx: Prisma.TransactionClient,
  auctionId: string,
): Promise<LockedAuctionLifecycleRow | null> {
  const rows = await tx.$queryRaw<LockedAuctionLifecycleRow[]>`
  SELECT
    id,
    batch_id,
    status::text as status,
    ends_ts,
    reserve_cents,
    quantity,
    confirm_window_hours,
    closed_ts,
    winning_bid_id
  FROM auction
  WHERE id = ${auctionId}
  FOR UPDATE
`;
  return rows[0] ?? null;
}
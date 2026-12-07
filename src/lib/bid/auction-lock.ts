import type { AuctionStatus, Prisma } from "@prisma/client";

export type LockedAuctionRow = {
  id: string;
  batch_id: string;
  status: AuctionStatus;
  ends_ts: Date;
  reserve_cents: number | null;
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
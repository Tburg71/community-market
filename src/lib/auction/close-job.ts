import { prisma } from "@/lib/db";
import { lockAuctionLifecycleRowForUpdate } from "@/lib/bid/auction-lock";
import { releaseBatchStock } from "@/lib/batch/stock-reservation";

import {
  notifyProducerBidNoWinner,
  notifyProvisionalBidWinner,
} from "./bid-close-notifications";
import { meetsReserve, pickHighestActiveBid } from "./bid-ranking";

export type AuctionCloseRunResult = {
  closed: number;
  skipped: number;
  withProvisionalWinner: number;
  releasedStock: number;
};

export type AuctionCloseOptions = {
  now?: Date;
  auctionIds?: string[];
};

export async function closeSingleAuctionAtEnd(
  auctionId: string,
  now: Date,
): Promise<
  | { kind: "skipped" }
  | { kind: "closed"; provisionalWinner: boolean; releasedStock: boolean }
> {
  const sms: Array<() => Promise<void>> = [];

  const outcome = await prisma.$transaction(async (tx) => {
    const locked = await lockAuctionLifecycleRowForUpdate(tx, auctionId);
    if (!locked || locked.status !== "open") {
      return { kind: "skipped" as const };
    }
    if (locked.ends_ts.getTime() > now.getTime()) {
      return { kind: "skipped" as const };
    }

    const bids = await tx.bid.findMany({
      where: { auctionId },
      select: {
        id: true,
        memberId: true,
        amountCents: true,
        placedAt: true,
        status: true,
      },
    });

    const highest = pickHighestActiveBid(bids);
    const batchRow = await tx.batch.findUnique({
      where: { id: locked.batch_id },
      select: {
        product: { select: { name: true, producerId: true } },
      },
    });
    const context = batchRow
      ? {
          productName: batchRow.product.name,
          producerId: batchRow.product.producerId,
        }
      : null;
    if (
      !highest ||
      !meetsReserve(highest.amountCents, locked.reserve_cents)
    ) {
      await tx.auction.update({
        where: { id: auctionId },
        data: { status: "closed", closedAt: now, winningBidId: null },
      });
      await tx.bid.updateMany({
        where: { auctionId, status: "active" },
        data: { status: "lost" },
      });
      await releaseBatchStock(tx, locked.batch_id, locked.quantity);

      if (context) {
        sms.push(() =>
          notifyProducerBidNoWinner({
            producerId: context.producerId,
            productName: context.productName,
            batchId: locked.batch_id,
          }),
        );
      }

      return {
        kind: "closed" as const,
        provisionalWinner: false,
        releasedStock: true,
      };
    }

    await tx.bid.update({
      where: { id: highest.id },
      data: { status: "provisional" },
    });
    await tx.auction.update({
      where: { id: auctionId },
      data: {
        status: "closed",
        closedAt: now,
        winningBidId: highest.id,
      },
    });

    if (context) {
      sms.push(() =>
        notifyProvisionalBidWinner({
          memberId: highest.memberId,
          bidId: highest.id,
          productName: context.productName,
          amountCents: highest.amountCents,
          confirmWindowHours: locked.confirm_window_hours,
        }),
      );
    }

    return {
      kind: "closed" as const,
      provisionalWinner: true,
      releasedStock: false,
    };
  });

  for (const send of sms) {
    await send();
  }

  return outcome;
}

export async function runAuctionCloseJob(
  options?: AuctionCloseOptions,
): Promise<AuctionCloseRunResult> {
  const now = options?.now ?? new Date();

  const due = await prisma.auction.findMany({
    where: {
      status: "open",
      endsAt: { lte: now },
      ...(options?.auctionIds?.length ? { id: { in: options.auctionIds } } : {}),
    },
    select: { id: true },
    orderBy: { endsAt: "asc" },
  });

  let closed = 0;
  let skipped = 0;
  let withProvisionalWinner = 0;
  let releasedStock = 0;

  for (const row of due) {
    const result = await closeSingleAuctionAtEnd(row.id, now);
    if (result.kind === "skipped") {
      skipped += 1;
      continue;
    }
    closed += 1;
    if (result.provisionalWinner) {
      withProvisionalWinner += 1;
    }
    if (result.releasedStock) {
      releasedStock += 1;
    }
  }

  return { closed, skipped, withProvisionalWinner, releasedStock };
}
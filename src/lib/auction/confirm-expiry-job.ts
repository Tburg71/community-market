import { prisma } from "@/lib/db";
import { lockAuctionLifecycleRowForUpdate } from "@/lib/bid/auction-lock";
import { releaseBatchStock } from "@/lib/batch/stock-reservation";

import {
  notifyNextProvisionalBidWinner,
  notifyProducerBidNoWinner,
} from "./bid-close-notifications";
import { pickNextActiveBidAfter } from "./bid-ranking";

export type AuctionConfirmExpiryRunResult = {
  lapsed: number;
  promoted: number;
  noWinner: number;
  skipped: number;
};

export type AuctionConfirmExpiryOptions = {
  now?: Date;
  auctionIds?: string[];
};

function confirmWindowDeadline(
  closedAt: Date,
  confirmWindowHours: number,
): Date {
  return new Date(closedAt.getTime() + confirmWindowHours * 3_600_000);
}

export async function expireSingleProvisionalWin(
  auctionId: string,
  now: Date,
): Promise<
  | { kind: "skipped" }
  | { kind: "lapsed"; promoted: boolean; noWinner: boolean }
> {
  const sms: Array<() => Promise<void>> = [];

  const outcome = await prisma.$transaction(async (tx) => {
    const locked = await lockAuctionLifecycleRowForUpdate(tx, auctionId);
    if (
      !locked ||
      locked.status !== "closed" ||
      !locked.winning_bid_id ||
      !locked.closed_ts
    ) {
      return { kind: "skipped" as const };
    }

    const deadline = confirmWindowDeadline(
      locked.closed_ts,
      locked.confirm_window_hours,
    );
    if (deadline.getTime() > now.getTime()) {
      return { kind: "skipped" as const };
    }

    const currentWinner = await tx.bid.findUnique({
      where: { id: locked.winning_bid_id },
      select: { id: true, status: true, memberId: true, amountCents: true },
    });
    if (!currentWinner || currentWinner.status !== "provisional") {
      return { kind: "skipped" as const };
    }

    await tx.bid.update({
      where: { id: currentWinner.id },
      data: { status: "lost" },
    });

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

    const context = await tx.batch.findUnique({
      where: { id: locked.batch_id },
      select: {
        product: { select: { name: true, producerId: true } },
      },
    });

    const next = pickNextActiveBidAfter(bids, currentWinner.id);
    if (next) {
      await tx.bid.update({
        where: { id: next.id },
        data: { status: "provisional" },
      });
      await tx.auction.update({
        where: { id: auctionId },
        data: { winningBidId: next.id, closedAt: now },
      });

      if (context) {
        sms.push(() =>
          notifyNextProvisionalBidWinner({
            memberId: next.memberId,
            bidId: next.id,
            productName: context.product.name,
            amountCents: next.amountCents,
            confirmWindowHours: locked.confirm_window_hours,
          }),
        );
      }

      return {
        kind: "lapsed" as const,
        promoted: true,
        noWinner: false,
      };
    }

    await tx.auction.update({
      where: { id: auctionId },
      data: { winningBidId: null },
    });
    await tx.bid.updateMany({
      where: { auctionId, status: "active" },
      data: { status: "lost" },
    });
    await releaseBatchStock(tx, locked.batch_id, locked.quantity);

    if (context) {
      sms.push(() =>
        notifyProducerBidNoWinner({
          producerId: context.product.producerId,
          productName: context.product.name,
          batchId: locked.batch_id,
        }),
      );
    }

    return {
      kind: "lapsed" as const,
      promoted: false,
      noWinner: true,
    };
  });

  for (const send of sms) {
    await send();
  }

  return outcome;
}

export async function runAuctionConfirmExpiryJob(
  options?: AuctionConfirmExpiryOptions,
): Promise<AuctionConfirmExpiryRunResult> {
  const now = options?.now ?? new Date();

  const candidates = await prisma.auction.findMany({
    where: {
      status: "closed",
      winningBidId: { not: null },
      closedAt: { not: null },
      ...(options?.auctionIds?.length ? { id: { in: options.auctionIds } } : {}),
    },
    select: {
      id: true,
      closedAt: true,
      confirmWindowHours: true,
    },
    orderBy: { closedAt: "asc" },
  });

  const due = candidates.filter((row) => {
    if (!row.closedAt) return false;
    const deadline = confirmWindowDeadline(row.closedAt, row.confirmWindowHours);
    return deadline.getTime() <= now.getTime();
  });

  let lapsed = 0;
  let promoted = 0;
  let noWinner = 0;
  let skipped = 0;

  for (const row of due) {
    const result = await expireSingleProvisionalWin(row.id, now);
    if (result.kind === "skipped") {
      skipped += 1;
      continue;
    }
    lapsed += 1;
    if (result.promoted) promoted += 1;
    if (result.noWinner) noWinner += 1;
  }

  return { lapsed, promoted, noWinner, skipped };
}
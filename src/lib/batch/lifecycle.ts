import type { BatchStatus } from "@prisma/client";

import { prisma } from "@/lib/db";

import {
  runOrderAutoConfirmJob,
  type OrderAutoConfirmRunResult,
} from "@/lib/order/order-auto-confirm";

import {
  runAuctionCloseJob,
  type AuctionCloseRunResult,
} from "@/lib/auction/close-job";

import { dispatchBatchOpenNotifications } from "./open-notifications";
import { promoteQueueEntriesForBatch } from "@/lib/queue/promotion";

export type BatchLifecycleRunResult = {
  opened: number;
  closed: number;
  skippedOpen: number;
  skippedClose: number;
  queuePromotions: number;
  orderAutoConfirm: OrderAutoConfirmRunResult;
  auctionClose: AuctionCloseRunResult;
  notifications: {
    keywordAlerts: number;
    productSubscriptions: number;
  };
};

export type BatchLifecycleOptions = {
  now?: Date;
  batchIds?: string[];
};

async function openDueBatches(
  now: Date,
  batchIds?: string[],
): Promise<{
  opened: number;
  skipped: number;
  keywordAlerts: number;
  productSubscriptions: number;
  queuePromotions: number;
}> {
  const due = await prisma.batch.findMany({
    where: {
      status: "scheduled",
      openAt: { lte: now },
      ...(batchIds?.length ? { id: { in: batchIds } } : {}),
    },
    select: {
      id: true,
      productId: true,
      product: { select: { name: true } },
    },
    orderBy: { openAt: "asc" },
  });

  let opened = 0;
  let skipped = 0;
  let keywordAlerts = 0;
  let productSubscriptions = 0;
  let queuePromotions = 0;

  for (const row of due) {
    const updated = await prisma.batch.updateMany({
      where: { id: row.id, status: "scheduled" },
      data: { status: "open" },
    });

    if (updated.count === 0) {
      skipped += 1;
      continue;
    }

    opened += 1;
    const notify = await dispatchBatchOpenNotifications(
      row.id,
      row.productId,
      row.product.name,
    );
    keywordAlerts += notify.keywordAlertsDispatched;
    productSubscriptions += notify.productSubscriptionsDispatched;
    const promotion = await promoteQueueEntriesForBatch(row.id, { now });
    queuePromotions += promotion.promoted;
  }

  return {
    opened,
    skipped,
    keywordAlerts,
    productSubscriptions,
    queuePromotions,
  };
}

async function closeDueBatches(
  now: Date,
  batchIds?: string[],
): Promise<{ closed: number; skipped: number }> {
  const due = await prisma.batch.findMany({
    where: {
      status: "open",
      closeAt: { lte: now },
      ...(batchIds?.length ? { id: { in: batchIds } } : {}),
    },
    select: { id: true },
    orderBy: { closeAt: "asc" },
  });

  let closed = 0;
  let skipped = 0;

  for (const row of due) {
    const updated = await prisma.batch.updateMany({
      where: { id: row.id, status: "open" },
      data: { status: "closed" },
    });
    if (updated.count === 0) {
      skipped += 1;
    } else {
      closed += 1;
    }
  }

  return { closed, skipped };
}

export async function runBatchLifecycleJobs(
  options?: BatchLifecycleOptions,
): Promise<BatchLifecycleRunResult> {
  const now = options?.now ?? new Date();

  const openResult = await openDueBatches(now, options?.batchIds);
  const closeResult = await closeDueBatches(now, options?.batchIds);
  const orderAutoConfirm = await runOrderAutoConfirmJob({ now });
  const auctionClose = await runAuctionCloseJob({ now });

  return {
    opened: openResult.opened,
    closed: closeResult.closed,
    skippedOpen: openResult.skipped,
    skippedClose: closeResult.skipped,
    queuePromotions: openResult.queuePromotions,
    orderAutoConfirm,
    auctionClose,
    notifications: {
      keywordAlerts: openResult.keywordAlerts,
      productSubscriptions: openResult.productSubscriptions,
    },
  };
}

export function batchLifecycleAuthorityIsPast(
  status: BatchStatus,
  openAt: Date,
  closeAt: Date,
  now: Date,
): "open" | "closed" | null {
  if (status === "cancelled" || status === "picked_up" || status === "ready") {
    return null;
  }
  if (closeAt.getTime() <= now.getTime()) {
    return "closed";
  }
  if (openAt.getTime() <= now.getTime()) {
    return "open";
  }
  return null;
}
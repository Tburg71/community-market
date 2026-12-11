import type { TriageSignalKind } from "@prisma/client";

import { prisma } from "@/lib/db";

export type TriageSignalInvestigationBid = {
  bidId: string;
  auctionId: string;
  amountCents: number;
  placedAt: Date;
  orderId: string | null;
  orderStatus: string | null;
};

export type TriageSignalInvestigationQueueEntry = {
  queueEntryId: string;
  joinedAt: Date;
  quantity: number;
  status: string;
};

export type TriageSignalFlagRow = {
  id: string;
  kind: TriageSignalKind;
  createdAt: Date;
  lastComputedAt: Date;
  memberId: string;
  memberDisplayName: string;
  producerId: string | null;
  producerDisplayName: string | null;
  productId: string | null;
  productName: string | null;
  winCount: number | null;
  badOrderCount: number | null;
  queueCancelCount: number | null;
  bids: TriageSignalInvestigationBid[];
  queueEntries: TriageSignalInvestigationQueueEntry[];
};

export async function listOpenTriageSignalFlags(input: {
  kind?: TriageSignalKind;
}): Promise<TriageSignalFlagRow[]> {
  const flags = await prisma.triageSignalFlag.findMany({
    where: {
      status: "open",
      ...(input.kind ? { kind: input.kind } : {}),
    },
    orderBy: [{ lastComputedAt: "desc" }],
    include: {
      member: { select: { displayName: true } },
      producer: { select: { displayName: true } },
      product: { select: { name: true } },
    },
  });

  const rows: TriageSignalFlagRow[] = [];
  for (const flag of flags) {
    rows.push({
      id: flag.id,
      kind: flag.kind,
      createdAt: flag.createdAt,
      lastComputedAt: flag.lastComputedAt,
      memberId: flag.memberId,
      memberDisplayName: flag.member.displayName,
      producerId: flag.producerId,
      producerDisplayName: flag.producer?.displayName ?? null,
      productId: flag.productId,
      productName: flag.product?.name ?? null,
      winCount: flag.winCount,
      badOrderCount: flag.badOrderCount,
      queueCancelCount: flag.queueCancelCount,
      bids:
        flag.kind === "bid_collusion" && flag.producerId
          ? await loadBidInvestigation(flag.memberId, flag.producerId)
          : [],
      queueEntries:
        flag.kind === "queue_cancel" && flag.productId
          ? await loadQueueInvestigation(flag.memberId, flag.productId)
          : [],
    });
  }
  return rows;
}

async function loadBidInvestigation(
  memberId: string,
  producerId: string,
): Promise<TriageSignalInvestigationBid[]> {
  const bids = await prisma.bid.findMany({
    where: {
      memberId,
      status: "won",
      ordersWon: { some: { producerId } },
    },
    orderBy: { placedAt: "desc" },
    select: {
      id: true,
      auctionId: true,
      amountCents: true,
      placedAt: true,
      ordersWon: {
        where: { producerId },
        select: { id: true, status: true },
        take: 1,
      },
    },
  });

  return bids.map((bid) => ({
    bidId: bid.id,
    auctionId: bid.auctionId,
    amountCents: bid.amountCents,
    placedAt: bid.placedAt,
    orderId: bid.ordersWon[0]?.id ?? null,
    orderStatus: bid.ordersWon[0]?.status ?? null,
  }));
}

async function loadQueueInvestigation(
  memberId: string,
  productId: string,
): Promise<TriageSignalInvestigationQueueEntry[]> {
  const config = await prisma.systemConfig.findUnique({ where: { id: 1 } });
  const windowDays = config?.queueCancelFlagWindowDays ?? 30;
  const since = new Date(Date.now() - windowDays * 86_400_000);

  const entries = await prisma.queueEntry.findMany({
    where: {
      memberId,
      productId,
      status: "cancelled",
      joinedAt: { gte: since },
    },
    orderBy: { joinedAt: "desc" },
    select: {
      id: true,
      joinedAt: true,
      quantity: true,
      status: true,
    },
  });

  return entries.map((entry) => ({
    queueEntryId: entry.id,
    joinedAt: entry.joinedAt,
    quantity: entry.quantity,
    status: entry.status,
  }));
}

export async function dismissTriageSignalFlag(input: {
  adminId: string;
  flagId: string;
  reason: string;
}): Promise<
  | { ok: true }
  | { ok: false; error: string; status: number }
> {
  const reason = input.reason.trim();
  if (reason.length < 3) {
    return { ok: false, error: "Reason is required (min 3 characters).", status: 422 };
  }

  const flag = await prisma.triageSignalFlag.findUnique({
    where: { id: input.flagId },
    select: { id: true, status: true, memberId: true, kind: true },
  });
  if (!flag) {
    return { ok: false, error: "Flag not found.", status: 404 };
  }
  if (flag.status === "dismissed") {
    return { ok: false, error: "Flag is already dismissed.", status: 409 };
  }

  const now = new Date();
  await prisma.$transaction([
    prisma.triageSignalFlag.update({
      where: { id: flag.id },
      data: {
        status: "dismissed",
        dismissedAt: now,
        dismissedByAdminId: input.adminId,
      },
    }),
    prisma.adminAction.create({
      data: {
        adminId: input.adminId,
        action: "other",
        targetPersonId: flag.memberId,
        targetEntityType: "triage_signal_flag",
        targetEntityId: flag.id,
        reason,
      },
    }),
  ]);

  return { ok: true };
}
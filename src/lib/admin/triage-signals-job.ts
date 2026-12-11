import { prisma } from "@/lib/db";

import { findBidCollusionCandidates } from "./bid-collusion-flags";
import { findQueueCancelCandidates } from "./queue-cancel-flags";

export type TriageSignalsJobResult = {
  bidCollusionCreated: number;
  bidCollusionUpdated: number;
  bidCollusionSkippedDismissed: number;
  queueCancelCreated: number;
  queueCancelUpdated: number;
  queueCancelSkippedDismissed: number;
};

async function syncCandidate(input: {
  kind: "bid_collusion" | "queue_cancel";
  dedupeKey: string;
  memberId: string;
  producerId?: string;
  productId?: string;
  winCount?: number;
  badOrderCount?: number;
  queueCancelCount?: number;
  computedAt: Date;
}): Promise<"created" | "updated" | "skipped_dismissed"> {
  const existing = await prisma.triageSignalFlag.findUnique({
    where: { dedupeKey: input.dedupeKey },
    select: { id: true, status: true },
  });

  if (existing?.status === "dismissed") {
    return "skipped_dismissed";
  }

  if (existing) {
    await prisma.triageSignalFlag.update({
      where: { id: existing.id },
      data: {
        winCount: input.winCount ?? null,
        badOrderCount: input.badOrderCount ?? null,
        queueCancelCount: input.queueCancelCount ?? null,
        lastComputedAt: input.computedAt,
      },
    });
    return "updated";
  }

  await prisma.triageSignalFlag.create({
    data: {
      kind: input.kind,
      dedupeKey: input.dedupeKey,
      memberId: input.memberId,
      producerId: input.producerId ?? null,
      productId: input.productId ?? null,
      winCount: input.winCount ?? null,
      badOrderCount: input.badOrderCount ?? null,
      queueCancelCount: input.queueCancelCount ?? null,
      lastComputedAt: input.computedAt,
    },
  });
  return "created";
}

/** UC-S-16 — daily bid collusion + queue cancel flag computation. */
export async function runTriageSignalsJob(
  now: Date = new Date(),
): Promise<TriageSignalsJobResult> {
  const config = await prisma.systemConfig.findUnique({ where: { id: 1 } });
  const winsThreshold = config?.bidCollusionThresholdWins ?? 3;
  const badOrderThreshold = config?.bidCollusionThresholdCancellations ?? 2;
  const queueThreshold = config?.queueCancelFlagThreshold ?? 3;
  const queueWindowDays = config?.queueCancelFlagWindowDays ?? 30;

  const result: TriageSignalsJobResult = {
    bidCollusionCreated: 0,
    bidCollusionUpdated: 0,
    bidCollusionSkippedDismissed: 0,
    queueCancelCreated: 0,
    queueCancelUpdated: 0,
    queueCancelSkippedDismissed: 0,
  };

  const [bidCandidates, queueCandidates] = await Promise.all([
    findBidCollusionCandidates(winsThreshold, badOrderThreshold),
    findQueueCancelCandidates(queueThreshold, queueWindowDays, now),
  ]);

  for (const candidate of bidCandidates) {
    const outcome = await syncCandidate({
      kind: "bid_collusion",
      dedupeKey: candidate.dedupeKey,
      memberId: candidate.memberId,
      producerId: candidate.producerId,
      winCount: candidate.winCount,
      badOrderCount: candidate.badOrderCount,
      computedAt: now,
    });
    if (outcome === "created") result.bidCollusionCreated += 1;
    else if (outcome === "updated") result.bidCollusionUpdated += 1;
    else result.bidCollusionSkippedDismissed += 1;
  }

  for (const candidate of queueCandidates) {
    const outcome = await syncCandidate({
      kind: "queue_cancel",
      dedupeKey: candidate.dedupeKey,
      memberId: candidate.memberId,
      productId: candidate.productId,
      queueCancelCount: candidate.queueCancelCount,
      computedAt: now,
    });
    if (outcome === "created") result.queueCancelCreated += 1;
    else if (outcome === "updated") result.queueCancelUpdated += 1;
    else result.queueCancelSkippedDismissed += 1;
  }

  return result;
}

export async function countOpenTriageSignalFlags(
  kind?: "bid_collusion" | "queue_cancel",
): Promise<number> {
  return prisma.triageSignalFlag.count({
    where: {
      status: "open",
      ...(kind ? { kind } : {}),
    },
  });
}
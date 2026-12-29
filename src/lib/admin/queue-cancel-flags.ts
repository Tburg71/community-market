import { prisma } from "@/lib/db";

export type QueueCancelCandidate = {
  dedupeKey: string;
  memberId: string;
  productId: string;
  queueCancelCount: number;
};

export function queueCancelDedupeKey(memberId: string, productId: string): string {
  return `queue_cancel:${memberId}:${productId}`;
}

/** UC-S-16 / §5.16 — member–product pairs with repeated queue cancels in the window. */
export async function findQueueCancelCandidates(
  threshold = 3,
  windowDays = 30,
  now: Date = new Date(),
): Promise<QueueCancelCandidate[]> {
  const since = new Date(now.getTime() - windowDays * 86_400_000);

  const rows = await prisma.queueEntry.findMany({
    where: {
      status: "cancelled",
      joinedAt: { gte: since },
    },
    select: {
      memberId: true,
      productId: true,
    },
  });

  const counts = new Map<string, { memberId: string; productId: string; count: number }>();
  for (const row of rows) {
    const key = `${row.memberId}:${row.productId}`;
    const existing = counts.get(key);
    if (existing) {
      existing.count += 1;
    } else {
      counts.set(key, {
        memberId: row.memberId,
        productId: row.productId,
        count: 1,
      });
    }
  }

  const candidates: QueueCancelCandidate[] = [];
  for (const { memberId, productId, count } of counts.values()) {
    if (count < threshold) continue;
    candidates.push({
      dedupeKey: queueCancelDedupeKey(memberId, productId),
      memberId,
      productId,
      queueCancelCount: count,
    });
  }
  return candidates;
}

export async function countQueueCancelFlags(
  threshold = 3,
  windowDays = 30,
  now: Date = new Date(),
): Promise<number> {
  const candidates = await findQueueCancelCandidates(threshold, windowDays, now);
  return candidates.length;
}
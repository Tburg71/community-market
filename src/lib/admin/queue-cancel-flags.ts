import { prisma } from "@/lib/db";

/** UC-S-16 / §5.16 — members flagged for repeated queue cancel on one product. */
export async function countQueueCancelFlags(
  threshold = 3,
  windowDays = 30,
  now: Date = new Date(),
): Promise<number> {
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

  const counts = new Map<string, number>();
  for (const row of rows) {
    const key = `${row.memberId}:${row.productId}`;
    counts.set(key, (counts.get(key) ?? 0) + 1);
  }

  let flags = 0;
  for (const count of counts.values()) {
    if (count >= threshold) {
      flags += 1;
    }
  }
  return flags;
}
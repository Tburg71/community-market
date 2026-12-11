import { prisma } from "@/lib/db";

const WINDOW_MS = 24 * 60 * 60 * 1000;
const MIN_OUTBOUND_MESSAGES = 10;
const FAILURE_RATE_THRESHOLD = 0.15;

export type SmsDeliveryAlertSummary = {
  active: boolean;
  failureRate: number;
  failureCount: number;
  totalTracked: number;
};

/** §9.16 — SMS delivery failure rate alert for triage signals. */
export async function getSmsDeliveryAlertSummary(
  now: Date = new Date(),
): Promise<SmsDeliveryAlertSummary> {
  const since = new Date(now.getTime() - WINDOW_MS);

  const grouped = await prisma.smsMessage.groupBy({
    by: ["status"],
    where: {
      direction: "outbound",
      createdAt: { gte: since },
      status: { in: ["sent", "delivered", "failed"] },
    },
    _count: { _all: true },
  });

  let failureCount = 0;
  let successCount = 0;
  for (const row of grouped) {
    if (row.status === "failed") {
      failureCount = row._count._all;
    } else {
      successCount += row._count._all;
    }
  }

  const totalTracked = failureCount + successCount;
  const failureRate = totalTracked > 0 ? failureCount / totalTracked : 0;
  const active =
    totalTracked >= MIN_OUTBOUND_MESSAGES &&
    failureRate >= FAILURE_RATE_THRESHOLD;

  return {
    active,
    failureRate,
    failureCount,
    totalTracked,
  };
}
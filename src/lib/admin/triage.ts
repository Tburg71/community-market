import { prisma } from "@/lib/db";

import { countBidCollusionFlagPairs } from "./bid-collusion-flags";
import { formatAgeInDays, pluralCount } from "./format-age";
import { countQueueCancelFlags } from "./queue-cancel-flags";
import { getSmsDeliveryAlertSummary } from "./sms-delivery-alert";
import type { TriageCard, TriageSnapshot } from "./triage-types";

const MS_PER_DAY = 86_400_000;
const OPEN_DISPUTE_STATUSES = ["open", "investigating"] as const;

function card(
  input: Omit<TriageCard, "reviewLabel"> & { reviewLabel?: string },
): TriageCard {
  return {
    ...input,
    reviewLabel: input.reviewLabel ?? "Review",
  };
}

export async function loadTriageSnapshot(now: Date = new Date()): Promise<TriageSnapshot> {
  const config = await prisma.systemConfig.findUnique({ where: { id: 1 } });

  const [
    pendingProducerRequests,
    openDisputes,
    oldestOpenDispute,
    pastDueProducers,
    trialsEndingSoon,
    bidCollusionFlags,
    queueCancelFlags,
    smsAlert,
  ] = await Promise.all([
    prisma.producerApplication.count({ where: { status: "pending" } }),
    prisma.dispute.count({
      where: { status: { in: [...OPEN_DISPUTE_STATUSES] } },
    }),
    prisma.dispute.findFirst({
      where: { status: { in: [...OPEN_DISPUTE_STATUSES] } },
      orderBy: { createdAt: "asc" },
      select: { createdAt: true },
    }),
    prisma.producerPlan.count({
      where: {
        tier: "paid",
        paidThrough: { not: null, lt: now },
      },
    }),
    prisma.producerPlan.count({
      where: {
        tier: "paid",
        paidThrough: { gt: now, lte: new Date(now.getTime() + 7 * MS_PER_DAY) },
      },
    }),
    countBidCollusionFlagPairs(
      config?.bidCollusionThresholdWins ?? 3,
      config?.bidCollusionThresholdCancellations ?? 2,
    ),
    countQueueCancelFlags(
      config?.queueCancelFlagThreshold ?? 3,
      config?.queueCancelFlagWindowDays ?? 30,
      now,
    ),
    getSmsDeliveryAlertSummary(now),
  ]);

  const openItems: TriageCard[] = [];

  if (pendingProducerRequests > 0) {
    openItems.push(
      card({
        id: "producer-requests",
        title: pluralCount(pendingProducerRequests, "producer request") + " awaiting",
        description: "New applications need a decision.",
        href: "/admin/users?producerApplications=pending",
      }),
    );
  }

  if (openDisputes > 0) {
    const oldestLabel = oldestOpenDispute
      ? `Oldest: ${formatAgeInDays(oldestOpenDispute.createdAt, now)}`
      : undefined;
    openItems.push(
      card({
        id: "disputes",
        title: pluralCount(openDisputes, "dispute") + " open",
        description: oldestLabel ?? "Review open disputes.",
        href: "/admin/disputes?status=open",
      }),
    );
  }

  if (pastDueProducers > 0) {
    openItems.push(
      card({
        id: "past-due-plans",
        title: pluralCount(pastDueProducers, "producer") + " past due on plan",
        description: "Paid plans expired; tiers may have reverted to free.",
        href: "/admin/subscriptions?filter=past-due",
      }),
    );
  }

  if (trialsEndingSoon > 0) {
    openItems.push(
      card({
        id: "trials-ending",
        title: pluralCount(trialsEndingSoon, "trial") + " ending in 7 days",
        description: "Paid through dates fall within the next week.",
        href: "/admin/subscriptions?filter=expiring",
      }),
    );
  }

  const signals: TriageCard[] = [];

  if (bidCollusionFlags > 0) {
    signals.push(
      card({
        id: "bid-collusion",
        title: pluralCount(bidCollusionFlags, "bid collusion flag"),
        description: "Bidder–producer pairs with repeated bad auction outcomes.",
        href: "/admin/auctions?signal=bid-collusion",
      }),
    );
  }

  if (queueCancelFlags > 0) {
    signals.push(
      card({
        id: "queue-cancel",
        title: pluralCount(queueCancelFlags, "queue cancel flag"),
        description: "Members with repeated queue joins/cancels on one product.",
        href: "/admin/orders?signal=queue-cancel",
      }),
    );
  }

  // Aggregation job failure persistence ships with background job observability (later task).
  const aggregationJobFailures = 0;
  if (aggregationJobFailures > 0) {
    signals.push(
      card({
        id: "job-failures",
        title: pluralCount(aggregationJobFailures, "aggregation job failure"),
        description: "Check cron logs and audit for failed background jobs.",
        href: "/admin/audit?signal=job-failures",
      }),
    );
  }

  if (smsAlert.active) {
    const ratePct = Math.round(smsAlert.failureRate * 100);
    signals.push(
      card({
        id: "sms-delivery",
        title: "SMS delivery failure rate alert",
        description: `${ratePct}% failed in the last 24h (${smsAlert.failureCount} of ${smsAlert.totalTracked} outbound).`,
        href: "/admin/audit?signal=sms-delivery",
      }),
    );
  }

  return { openItems, signals };
}
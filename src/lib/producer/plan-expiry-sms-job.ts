import { prisma } from "@/lib/db";
import {
  dispatchPlanExpiredNotification,
  dispatchPlanExpiringSoonNotification,
} from "@/lib/sms/plan-notifications";

import {
  computeHasElevatedProducerLimits,
  type ProducerPlanSnapshot,
} from "./capacity-limits";
import {
  runProducerCapLifoPause,
  type ProducerCapLifoTrigger,
} from "./lifo-cap-pause";

const MS_PER_DAY = 86_400_000;
const T14_DAYS = 14;

export type PlanExpirySmsJobResult = {
  expiringSoonSent: number;
  expiredSent: number;
  lifoProducersPaused: number;
};

function lifoTriggerForLapse(
  plan: ProducerPlanSnapshot,
  now: Date,
  since: Date,
): ProducerCapLifoTrigger {
  const sponsorLapsed =
    plan.sponsorThrough !== null &&
    plan.sponsorThrough.getTime() <= now.getTime() &&
    plan.sponsorThrough.getTime() > since.getTime();
  if (sponsorLapsed) return "sponsor_through_lapsed";
  return "paid_through_lapsed";
}

async function recentlySentTemplate(
  personId: string,
  templateKey: string,
  since: Date,
): Promise<boolean> {
  const row = await prisma.smsMessage.findFirst({
    where: {
      personId,
      templateKey,
      direction: "outbound",
      createdAt: { gte: since },
      status: { in: ["sent", "delivered", "deferred"] },
    },
    select: { id: true },
  });
  return Boolean(row);
}

/** UC-S-15 / §8.2 plan expiry SMS (idempotent per template window). */
export async function runPlanExpirySmsJob(
  now: Date = new Date(),
): Promise<PlanExpirySmsJobResult> {
  const since = new Date(now.getTime() - MS_PER_DAY);
  const allPlans = await prisma.producerPlan.findMany({
    select: {
      producerId: true,
      tier: true,
      paidThrough: true,
      sponsorThrough: true,
    },
  });

  let lifoProducersPaused = 0;
  for (const plan of allPlans) {
    const wasElevated = computeHasElevatedProducerLimits(plan, since);
    const isElevated = computeHasElevatedProducerLimits(plan, now);
    if (wasElevated && !isElevated) {
      const result = await runProducerCapLifoPause({
        producerId: plan.producerId,
        trigger: lifoTriggerForLapse(plan, now, since),
      });
      if (result.pausedCount > 0) {
        lifoProducersPaused += 1;
      }
    }
  }

  const plans = allPlans.filter(
    (plan) => plan.tier === "paid" && plan.paidThrough !== null,
  );

  let expiringSoonSent = 0;
  let expiredSent = 0;

  for (const plan of plans) {
    const paidThrough = plan.paidThrough;
    if (!paidThrough) continue;

    if (paidThrough.getTime() <= now.getTime()) {
      const since = new Date(now.getTime() - 7 * MS_PER_DAY);
      const already = await recentlySentTemplate(
        plan.producerId,
        "plan_expired",
        since,
      );
      if (!already) {
        await dispatchPlanExpiredNotification({ producerId: plan.producerId });
        expiredSent += 1;
      }
      continue;
    }

    const daysUntil =
      (paidThrough.getTime() - now.getTime()) / MS_PER_DAY;
    if (daysUntil <= T14_DAYS) {
      const since = new Date(now.getTime() - 7 * MS_PER_DAY);
      const already = await recentlySentTemplate(
        plan.producerId,
        "plan_expiring_soon",
        since,
      );
      if (!already) {
        await dispatchPlanExpiringSoonNotification({
          producerId: plan.producerId,
          paidThrough,
        });
        expiringSoonSent += 1;
      }
    }
  }

  return { expiringSoonSent, expiredSent, lifoProducersPaused };
}
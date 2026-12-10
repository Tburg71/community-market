import { prisma } from "@/lib/db";
import {
  dispatchPlanExpiredNotification,
  dispatchPlanExpiringSoonNotification,
} from "@/lib/sms/plan-notifications";

const MS_PER_DAY = 86_400_000;
const T14_DAYS = 14;

export type PlanExpirySmsJobResult = {
  expiringSoonSent: number;
  expiredSent: number;
};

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
  const plans = await prisma.producerPlan.findMany({
    where: { tier: "paid", paidThrough: { not: null } },
    select: { producerId: true, paidThrough: true },
  });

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

  return { expiringSoonSent, expiredSent };
}
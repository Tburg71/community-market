import type { ProducerPlanTier } from "@prisma/client";

import { computeEffectiveTier } from "@/lib/producer/plan-display";

export type SponsorPlanSnapshot = {
  tier: ProducerPlanTier;
  paidThrough: Date | null;
  sponsorThrough: Date | null;
};

/** Producer appears on the sponsor directory while sponsor or paid plan is current. */
export function isProducerSponsorVisible(
  plan: SponsorPlanSnapshot | null | undefined,
  now: Date = new Date(),
): boolean {
  if (!plan) return false;
  if (plan.sponsorThrough && plan.sponsorThrough.getTime() > now.getTime()) {
    return true;
  }
  return computeEffectiveTier(plan.tier, plan.paidThrough, now) === "paid";
}
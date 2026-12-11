import type { ProducerPlanTier } from "@prisma/client";

import { prisma } from "@/lib/db";
import { computeEffectiveTier } from "@/lib/producer/plan-display";

export type EffectiveProducerTier = ProducerPlanTier;

export async function getEffectiveProducerTier(
  producerId: string,
  now: Date = new Date(),
): Promise<EffectiveProducerTier> {
  const plan = await prisma.producerPlan.findUnique({
    where: { producerId },
  });
  if (!plan) return "free";
  return computeEffectiveTier(plan.tier, plan.paidThrough, now);
}
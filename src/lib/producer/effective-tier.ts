import type { ProducerPlanTier } from "@prisma/client";

import { prisma } from "@/lib/db";

export type EffectiveProducerTier = ProducerPlanTier;

export async function getEffectiveProducerTier(
  producerId: string,
): Promise<EffectiveProducerTier> {
  const plan = await prisma.producerPlan.findUnique({
    where: { producerId },
  });
  if (!plan || plan.tier !== "paid") {
    return "free";
  }
  if (!plan.paidThrough || plan.paidThrough <= new Date()) {
    return "free";
  }
  return "paid";
}
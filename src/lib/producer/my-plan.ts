import { prisma } from "@/lib/db";
import {
  loadProducerCapacityUsage,
  type ProducerCapacityUsage,
} from "@/lib/producer/capacity-limits";
import { isPlanExpiringWithinDays } from "@/lib/producer/plan-display";

export type ProducerMyPlanView = ProducerCapacityUsage & {
  storedTier: "free" | "paid";
  paidExpired: boolean;
  expiringSoon: boolean;
};

export async function loadProducerMyPlan(
  producerId: string,
  now: Date = new Date(),
): Promise<ProducerMyPlanView> {
  const [usage, plan] = await Promise.all([
    loadProducerCapacityUsage(producerId, now),
    prisma.producerPlan.findUnique({ where: { producerId } }),
  ]);
  const storedTier = plan?.tier ?? "free";
  const paidThrough = usage.paidThrough;
  const paidExpired =
    paidThrough !== null && paidThrough.getTime() <= now.getTime();

  return {
    ...usage,
    storedTier,
    paidExpired,
    expiringSoon: isPlanExpiringWithinDays(paidThrough, 14, now),
  };
}
import type { ProducerPlanTier } from "@prisma/client";

export type ProducerPlanListStatus = "free" | "paid" | "expired";

export function computeEffectiveTier(
  tier: ProducerPlanTier,
  paidThrough: Date | null,
  now: Date = new Date(),
): ProducerPlanTier {
  if (tier !== "paid") return "free";
  if (!paidThrough || paidThrough.getTime() <= now.getTime()) return "free";
  return "paid";
}

export function computePlanListStatus(
  tier: ProducerPlanTier,
  paidThrough: Date | null,
  now: Date = new Date(),
): ProducerPlanListStatus {
  if (tier === "paid") {
    if (!paidThrough || paidThrough.getTime() <= now.getTime()) {
      return "expired";
    }
    return "paid";
  }
  return "free";
}

const MS_PER_DAY = 86_400_000;

export function isPlanExpiringWithinDays(
  paidThrough: Date | null,
  days: number,
  now: Date = new Date(),
): boolean {
  if (!paidThrough || paidThrough.getTime() <= now.getTime()) return false;
  const daysUntil = (paidThrough.getTime() - now.getTime()) / MS_PER_DAY;
  return daysUntil <= days;
}
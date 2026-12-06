import type { TrustBadgeTier } from "@prisma/client";

export type TrustBadgeThresholds = {
  establishedMinWeighted: number;
  trustedMinWeighted: number;
  establishedMinAverageTenths: number;
  trustedMinAverageTenths: number;
};

export type EligibleTrustRatingRow = {
  score: number;
  weight: number;
};

/** Badge tier from weighted aggregates (§5.19). */
export function computeTrustBadgeTier(
  rows: EligibleTrustRatingRow[],
  thresholds: TrustBadgeThresholds,
): TrustBadgeTier {
  let weightedSum = 0;
  let weightTotal = 0;
  for (const row of rows) {
    if (row.weight <= 0) continue;
    weightedSum += row.score * row.weight;
    weightTotal += row.weight;
  }

  if (weightTotal <= 0) {
    return "new";
  }

  const weightedAverageTenths = (weightedSum / weightTotal) * 10;

  const meetsTrusted =
    weightTotal >= thresholds.trustedMinWeighted &&
    weightedAverageTenths >= thresholds.trustedMinAverageTenths;

  if (meetsTrusted) {
    return "trusted";
  }

  const meetsEstablished =
    weightTotal >= thresholds.establishedMinWeighted &&
    weightedAverageTenths >= thresholds.establishedMinAverageTenths;

  if (meetsEstablished) {
    return "established";
  }

  return "new";
}

type OrderRatingSnapshot = {
  raterId: string;
  rateeId: string;
  score: number;
  voidedAt: Date | null;
};

/**
 * Weight for one rating row toward the ratee's badge math.
 * Mutual (both submitted) → 1.0; one-sided after window close → 0.5; else 0.
 */
export function trustRatingBadgeWeight(
  row: OrderRatingSnapshot,
  allForOrder: OrderRatingSnapshot[],
  windowClosed: boolean,
): number {
  if (row.voidedAt) return 0;

  const active = allForOrder.filter((r) => !r.voidedAt);
  const mutual = active.length >= 2;
  if (mutual) return 1;
  if (windowClosed && active.length === 1 && active[0]?.raterId === row.raterId) {
    return 0.5;
  }
  return 0;
}
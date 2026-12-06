import { prisma } from "@/lib/db";

import {
  computeTrustBadgeTier,
  trustRatingBadgeWeight,
  type TrustBadgeThresholds,
} from "./trust-badge-math";
import { trustRatingWindowEndsAt } from "./trust-rating-window";

export type RecomputeTrustBadgesResult = {
  personsScanned: number;
  personsUpdated: number;
};

function thresholdsFromConfig(config: {
  trustBadgeEstablishedMinWeighted: number;
  trustBadgeTrustedMinWeighted: number;
  trustBadgeEstablishedMinAverage: number;
  trustBadgeTrustedMinAverage: number;
}): TrustBadgeThresholds {
  return {
    establishedMinWeighted: config.trustBadgeEstablishedMinWeighted,
    trustedMinWeighted: config.trustBadgeTrustedMinWeighted,
    establishedMinAverageTenths: config.trustBadgeEstablishedMinAverage,
    trustedMinAverageTenths: config.trustBadgeTrustedMinAverage,
  };
}

/**
 * Recompute badge tiers for persons with rating activity (UC-S-18).
 * Skips voided rows (UC-SC-128).
 */
export async function recomputeTrustBadgeTiers(
  now: Date = new Date(),
): Promise<RecomputeTrustBadgesResult> {
  const config = await prisma.systemConfig.findUnique({ where: { id: 1 } });
  if (!config) {
    throw new Error("SystemConfig row missing");
  }
  const thresholds = thresholdsFromConfig(config);

  const ratings = await prisma.orderTrustRating.findMany({
    where: { voidedAt: null },
    select: {
      rateeId: true,
      raterId: true,
      score: true,
      voidedAt: true,
      orderId: true,
      order: { select: { pickedUpAt: true } },
    },
  });

  const byOrder = new Map<string, typeof ratings>();
  for (const row of ratings) {
    const list = byOrder.get(row.orderId) ?? [];
    list.push(row);
    byOrder.set(row.orderId, list);
  }

  const rowsByPerson = new Map<string, { score: number; weight: number }[]>();

  for (const row of ratings) {
    const orderRows = byOrder.get(row.orderId) ?? [];
    const pickedUpAt = row.order.pickedUpAt;
    const windowClosed =
      pickedUpAt != null &&
      now.getTime() >=
        trustRatingWindowEndsAt(pickedUpAt, config.trustRatingWindowDays).getTime();

    const weight = trustRatingBadgeWeight(
      {
        raterId: row.raterId,
        rateeId: row.rateeId,
        score: row.score,
        voidedAt: row.voidedAt,
      },
      orderRows.map((r) => ({
        raterId: r.raterId,
        rateeId: r.rateeId,
        score: r.score,
        voidedAt: r.voidedAt,
      })),
      windowClosed,
    );

    if (weight <= 0) continue;

    const list = rowsByPerson.get(row.rateeId) ?? [];
    list.push({ score: row.score, weight });
    rowsByPerson.set(row.rateeId, list);
  }

  const personIds = new Set<string>([
    ...ratings.map((r) => r.rateeId),
    ...(await prisma.person.findMany({
      where: { trustBadgeTier: { not: "new" } },
      select: { id: true },
    })).map((p) => p.id),
  ]);

  let personsUpdated = 0;
  for (const personId of personIds) {
    const eligible = rowsByPerson.get(personId) ?? [];
    const nextTier = computeTrustBadgeTier(eligible, thresholds);
    const updated = await prisma.person.updateMany({
      where: { id: personId, trustBadgeTier: { not: nextTier } },
      data: { trustBadgeTier: nextTier, trustBadgeUpdated: now },
    });
    if (updated.count > 0) personsUpdated += 1;
  }

  return {
    personsScanned: personIds.size,
    personsUpdated,
  };
}
import { isRemovedPerson } from "@/lib/admin/user-management/constants";
import { prisma } from "@/lib/db";
import {
  computeHasElevatedProducerLimits,
  loadProducerCapacityConfig,
  resolveProducerActiveProductLimit,
} from "@/lib/producer/capacity-limits";
import {
  computeEffectiveTier,
  computePlanListStatus,
  isPlanExpiringWithinDays,
  type ProducerPlanListStatus,
} from "@/lib/producer/plan-display";

export type ProducerPlanFilter =
  | "all"
  | "past-due"
  | "expiring"
  | "over-free-cap";

export type AdminProducerPlanRow = {
  producerId: string;
  displayName: string;
  email: string;
  tier: "free" | "paid";
  paidThrough: Date | null;
  sponsorThrough: Date | null;
  effectiveTier: "free" | "paid";
  hasElevatedProducerLimits: boolean;
  activeCount: number;
  activeLimit: number;
  freeActiveLimit: number;
  overFreeLimitWithoutElevation: boolean;
  listStatus: ProducerPlanListStatus;
  notes: string | null;
};

export async function loadAdminProducerPlans(
  filter: ProducerPlanFilter,
  now: Date = new Date(),
): Promise<AdminProducerPlanRow[]> {
  const [producers, activeCounts, capacityConfig] = await Promise.all([
    prisma.person.findMany({
      where: {
        roles: { some: { role: "producer" } },
      },
      orderBy: { displayName: "asc" },
      select: {
        id: true,
        displayName: true,
        email: true,
        producerPlan: {
          select: {
            tier: true,
            paidThrough: true,
            sponsorThrough: true,
            notes: true,
          },
        },
      },
    }),
    prisma.product.groupBy({
      by: ["producerId"],
      where: { status: "active" },
      _count: { _all: true },
    }),
    loadProducerCapacityConfig(),
  ]);

  const activeCountMap = new Map(
    activeCounts.map((row) => [row.producerId, row._count._all]),
  );
  const freeActiveLimit = resolveProducerActiveProductLimit(capacityConfig, false);

  const activeProducers = producers.filter((person) => !isRemovedPerson(person));

  const rows: AdminProducerPlanRow[] = activeProducers.map((person) => {
    const plan = person.producerPlan;
    const tier = plan?.tier ?? "free";
    const paidThrough = plan?.paidThrough ?? null;
    const sponsorThrough = plan?.sponsorThrough ?? null;
    const planSnapshot =
      plan ?
        { tier, paidThrough, sponsorThrough }
      : null;
    const elevated = computeHasElevatedProducerLimits(planSnapshot, now);
    const activeCount = activeCountMap.get(person.id) ?? 0;
    const activeLimit = resolveProducerActiveProductLimit(capacityConfig, elevated);
    return {
      producerId: person.id,
      displayName: person.displayName,
      email: person.email,
      tier,
      paidThrough,
      sponsorThrough,
      effectiveTier: computeEffectiveTier(tier, paidThrough, now),
      hasElevatedProducerLimits: elevated,
      activeCount,
      activeLimit,
      freeActiveLimit,
      overFreeLimitWithoutElevation: !elevated && activeCount > freeActiveLimit,
      listStatus: computePlanListStatus(tier, paidThrough, now),
      notes: plan?.notes ?? null,
    };
  });

  switch (filter) {
    case "past-due":
      return rows.filter((row) => row.listStatus === "expired");
    case "expiring":
      return rows.filter((row) =>
        isPlanExpiringWithinDays(row.paidThrough, 14, now),
      );
    case "over-free-cap":
      return rows.filter((row) => row.overFreeLimitWithoutElevation);
    default:
      return rows;
  }
}
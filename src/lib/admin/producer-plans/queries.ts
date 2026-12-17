import { isRemovedPerson } from "@/lib/admin/user-management/constants";
import { prisma } from "@/lib/db";
import {
  computeEffectiveTier,
  computePlanListStatus,
  isPlanExpiringWithinDays,
  type ProducerPlanListStatus,
} from "@/lib/producer/plan-display";

export type ProducerPlanFilter = "all" | "past-due" | "expiring";

export type AdminProducerPlanRow = {
  producerId: string;
  displayName: string;
  email: string;
  tier: "free" | "paid";
  paidThrough: Date | null;
  sponsorThrough: Date | null;
  effectiveTier: "free" | "paid";
  listStatus: ProducerPlanListStatus;
  notes: string | null;
};

export async function loadAdminProducerPlans(
  filter: ProducerPlanFilter,
  now: Date = new Date(),
): Promise<AdminProducerPlanRow[]> {
  const producers = await prisma.person.findMany({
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
  });

  const activeProducers = producers.filter((person) => !isRemovedPerson(person));

  const rows: AdminProducerPlanRow[] = activeProducers.map((person) => {
    const plan = person.producerPlan;
    const tier = plan?.tier ?? "free";
    const paidThrough = plan?.paidThrough ?? null;
    const sponsorThrough = plan?.sponsorThrough ?? null;
    return {
      producerId: person.id,
      displayName: person.displayName,
      email: person.email,
      tier,
      paidThrough,
      sponsorThrough,
      effectiveTier: computeEffectiveTier(tier, paidThrough, now),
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
    default:
      return rows;
  }
}
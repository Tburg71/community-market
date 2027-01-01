import type { Prisma } from "@prisma/client";

export type LockedCapacityPoolRow = {
  creation_event_id: string;
  production_quantity: number | null;
  available_quantity: number | null;
};

export async function lockCapacityPoolForUpdate(
  tx: Prisma.TransactionClient,
  creationEventId: string,
): Promise<LockedCapacityPoolRow | null> {
  const rows = await tx.$queryRaw<LockedCapacityPoolRow[]>`
    SELECT
      creation_event_id,
      production_quantity,
      available_quantity
    FROM batch_capacity_pool
    WHERE creation_event_id = ${creationEventId}
    FOR UPDATE
  `;
  return rows?.[0] ?? null;
}

export async function findCapacityPoolAvailable(
  creationEventId: string,
): Promise<number | null> {
  const { prisma } = await import("@/lib/db");
  const pool = await prisma.batchCapacityPool.findUnique({
    where: { creationEventId },
    select: { availableQuantity: true },
  });
  return pool?.availableQuantity ?? null;
}

/** Per-row stock when no pool exists; pool quantity when the group shares a pool. */
export async function resolveEffectiveBatchAvailableQuantity(
  creationEventId: string,
  rowAvailableQuantity: number | null,
): Promise<number | null> {
  const { prisma } = await import("@/lib/db");
  const pool = await prisma.batchCapacityPool.findUnique({
    where: { creationEventId },
    select: { availableQuantity: true },
  });
  if (pool) {
    return pool.availableQuantity;
  }
  return rowAvailableQuantity;
}

export async function loadCapacityPoolsByCreationEventIds(
  creationEventIds: string[],
): Promise<
  Map<
    string,
    {
      productionQuantity: number | null;
      availableQuantity: number | null;
      memberPicksHandoffDate: boolean;
    }
  >
> {
  if (creationEventIds.length === 0) {
    return new Map();
  }
  const { prisma } = await import("@/lib/db");
  const pools = await prisma.batchCapacityPool.findMany({
    where: { creationEventId: { in: creationEventIds } },
    select: {
      creationEventId: true,
      productionQuantity: true,
      availableQuantity: true,
      memberPicksHandoffDate: true,
    },
  });
  return new Map(
    pools.map((p) => [
      p.creationEventId,
      {
        productionQuantity: p.productionQuantity,
        availableQuantity: p.availableQuantity,
        memberPicksHandoffDate: p.memberPicksHandoffDate,
      },
    ]),
  );
}

/** Earliest per-row close among a roving group defines the shared group close_ts. */
export function deriveSharedGroupCloseAt(closeAts: Date[]): Date {
  if (closeAts.length === 0) {
    throw new Error("At least one close time is required");
  }
  let min = closeAts[0]!.getTime();
  for (const close of closeAts) {
    min = Math.min(min, close.getTime());
  }
  return new Date(min);
}
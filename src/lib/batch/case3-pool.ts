import type { Batch, Prisma } from "@prisma/client";
import { Prisma as PrismaNamespace } from "@prisma/client";

import { pickupWindowStart } from "@/lib/member/browse-catalog";

export type Case3CapacityPool = {
  creationEventId: string;
  productionQuantity: number;
  availableQuantity: number;
  leadTimeDays: number;
  maxUnitsPerPickupDay: number | null;
  maxPickupDaysAhead: number | null;
  listingOpenAt: Date | null;
  listingCloseAt: Date | null;
};

export type Case3PoolRow = {
  creation_event_id: string;
  production_quantity: number | null;
  available_quantity: number | null;
  lead_time_days: number | null;
  max_units_per_pickup_day: number | null;
  max_pickup_days_ahead: number | null;
  listing_open_ts: Date | null;
  listing_close_ts: Date | null;
  member_picks_handoff_date: boolean;
};

export async function lockCase3PoolForUpdate(
  tx: Prisma.TransactionClient,
  creationEventId: string,
): Promise<Case3PoolRow | null> {
  const rows = await tx.$queryRaw<Case3PoolRow[]>`
    SELECT
      creation_event_id,
      production_quantity,
      available_quantity,
      lead_time_days,
      max_units_per_pickup_day,
      max_pickup_days_ahead,
      listing_open_ts,
      listing_close_ts,
      member_picks_handoff_date
    FROM batch_capacity_pool
    WHERE creation_event_id = ${creationEventId}
    FOR UPDATE
  `;
  const row = rows[0];
  if (!row?.member_picks_handoff_date) {
    return null;
  }
  return row;
}

export async function findCase3Pool(
  creationEventId: string,
): Promise<Case3CapacityPool | null> {
  const { prisma } = await import("@/lib/db");
  const pool = await prisma.batchCapacityPool.findUnique({
    where: { creationEventId },
  });
  if (!pool?.memberPicksHandoffDate) {
    return null;
  }
  if (
    pool.productionQuantity == null ||
    pool.availableQuantity == null ||
    pool.leadTimeDays == null ||
    pool.leadTimeDays !== 0
  ) {
    return null;
  }
  return {
    creationEventId: pool.creationEventId,
    productionQuantity: pool.productionQuantity,
    availableQuantity: pool.availableQuantity,
    leadTimeDays: 0,
    maxUnitsPerPickupDay: pool.maxUnitsPerPickupDay,
    maxPickupDaysAhead: pool.maxPickupDaysAhead,
    listingOpenAt: pool.listingOpenAt,
    listingCloseAt: pool.listingCloseAt,
  };
}

export async function findCase3PoolInTx(
  tx: Prisma.TransactionClient,
  creationEventId: string,
): Promise<Case3CapacityPool | null> {
  const pool = await tx.batchCapacityPool.findUnique({
    where: { creationEventId },
  });
  if (!pool?.memberPicksHandoffDate) {
    return null;
  }
  if (
    pool.productionQuantity == null ||
    pool.availableQuantity == null ||
    pool.leadTimeDays == null ||
    pool.leadTimeDays !== 0
  ) {
    return null;
  }
  return {
    creationEventId: pool.creationEventId,
    productionQuantity: pool.productionQuantity,
    availableQuantity: pool.availableQuantity,
    leadTimeDays: 0,
    maxUnitsPerPickupDay: pool.maxUnitsPerPickupDay,
    maxPickupDaysAhead: pool.maxPickupDaysAhead,
    listingOpenAt: pool.listingOpenAt,
    listingCloseAt: pool.listingCloseAt,
  };
}

/** Anchor row: pool Case 3, batch mode, no pickup window snapshot yet. */
export function isCase3AnchorBatch(
  batch: Pick<Batch, "mode" | "sourceOfferingBatchId" | "effectivePickupWindow">,
  poolMemberPicksHandoffDate: boolean,
): boolean {
  if (!poolMemberPicksHandoffDate) return false;
  if (batch.mode !== "batch" || batch.sourceOfferingBatchId != null) {
    return false;
  }
  return pickupWindowStart(batch.effectivePickupWindow) == null;
}

/** Per-date handoff row materialized at order commit. */
export function isCase3MaterializedHandoffBatch(
  batch: Pick<Batch, "mode" | "sourceOfferingBatchId" | "effectivePickupWindow">,
  poolMemberPicksHandoffDate: boolean,
): boolean {
  if (!poolMemberPicksHandoffDate) return false;
  if (batch.mode !== "batch" || batch.sourceOfferingBatchId != null) {
    return false;
  }
  return pickupWindowStart(batch.effectivePickupWindow) != null;
}

export function case3MaterializedBatchWhere(
  creationEventId: string,
): Prisma.BatchWhereInput {
  return {
    creationEventId,
    mode: "batch",
    sourceOfferingBatchId: null,
    effectivePickupWindow: { not: PrismaNamespace.DbNull },
  };
}
import type { Prisma } from "@prisma/client";

import { prisma } from "@/lib/db";

import {
  aggregateCommittedUnitsFromSlices,
  effectiveCommittedUnitsForPickupDate,
  sumOrderQuantitiesForPickupLocalDate,
} from "./mto-day-cap";

export type MtoGroupDayCapPool = {
  creationEventId: string;
  maxUnitsPerPickupDay: number;
};

const sliceOrdersSelect = {
  effectivePickupWindow: true,
  orders: {
    select: {
      status: true,
      items: { select: { quantity: true } },
    },
  },
  pickupLocation: { select: { state: true } },
} as const;

export type MtoGroupSliceRow = Prisma.BatchGetPayload<{
  select: typeof sliceOrdersSelect;
}>;

export async function findMtoGroupDayCapPool(
  creationEventId: string | null,
): Promise<MtoGroupDayCapPool | null> {
  if (!creationEventId) {
    return null;
  }
  const pool = await prisma.batchCapacityPool.findUnique({
    where: { creationEventId },
    select: { creationEventId: true, maxUnitsPerPickupDay: true },
  });
  if (pool?.maxUnitsPerPickupDay == null) {
    return null;
  }
  return {
    creationEventId: pool.creationEventId,
    maxUnitsPerPickupDay: pool.maxUnitsPerPickupDay,
  };
}

export async function findMtoGroupDayCapPoolInTx(
  tx: Prisma.TransactionClient,
  creationEventId: string | null,
): Promise<MtoGroupDayCapPool | null> {
  if (!creationEventId) {
    return null;
  }
  const pool = await tx.batchCapacityPool.findUnique({
    where: { creationEventId },
    select: { creationEventId: true, maxUnitsPerPickupDay: true },
  });
  if (pool?.maxUnitsPerPickupDay == null) {
    return null;
  }
  return {
    creationEventId: pool.creationEventId,
    maxUnitsPerPickupDay: pool.maxUnitsPerPickupDay,
  };
}

export async function listMtoOfferingIdsInGroup(
  client: Prisma.TransactionClient | typeof prisma,
  creationEventId: string,
): Promise<string[]> {
  const rows = await client.batch.findMany({
    where: {
      creationEventId,
      mode: "made_to_order",
      sourceOfferingBatchId: null,
      archivedAt: null,
    },
    select: { id: true },
  });
  return rows.map((r) => r.id);
}

export function mergeGroupCommittedUnitsByDate(input: {
  groupCapRows: Array<{ pickupLocalDate: Date; committedUnits: number }>;
  groupSlices: MtoGroupSliceRow[];
}): Map<string, number> {
  const orderTotals = sumOrderQuantitiesByDateAcrossSlices(input.groupSlices);

  const merged = new Map<string, number>(orderTotals);
  for (const row of input.groupCapRows) {
    const dateKey = row.pickupLocalDate.toISOString().slice(0, 10);
    const fromOrders = merged.get(dateKey) ?? 0;
    merged.set(
      dateKey,
      effectiveCommittedUnitsForPickupDate(row.committedUnits, fromOrders),
    );
  }
  return merged;
}

export function sumOrderQuantitiesByDateAcrossSlices(
  slices: MtoGroupSliceRow[],
): Map<string, number> {
  const merged = new Map<string, number>();
  const byOfferingState = new Map<string, MtoGroupSliceRow[]>();

  for (const slice of slices) {
    const usState = slice.pickupLocation.state;
    const key = usState;
    const bucket = byOfferingState.get(key) ?? [];
    bucket.push(slice);
    byOfferingState.set(key, bucket);
  }

  for (const [usState, stateSlices] of byOfferingState) {
    const partial = aggregateCommittedUnitsFromSlices({
      capRows: [],
      materializedSlices: stateSlices,
      usState,
    });
    for (const [date, qty] of partial) {
      merged.set(date, (merged.get(date) ?? 0) + qty);
    }
  }

  return merged;
}

export function sumOrderQuantitiesForPickupLocalDateAcrossGroup(
  slices: MtoGroupSliceRow[],
  pickupLocalDate: string,
): number {
  let total = 0;
  for (const slice of slices) {
    total += sumOrderQuantitiesForPickupLocalDate(
      [slice],
      pickupLocalDate,
      slice.pickupLocation.state,
    );
  }
  return total;
}

export async function loadGroupCommittedUnitsByDate(
  client: Prisma.TransactionClient | typeof prisma,
  pool: MtoGroupDayCapPool,
  earliestDate: string,
  horizonEndDate: string,
): Promise<Map<string, number>> {
  const offeringIds = await listMtoOfferingIdsInGroup(client, pool.creationEventId);
  if (offeringIds.length === 0) {
    return new Map();
  }

  const dateGte = new Date(`${earliestDate}T00:00:00.000Z`);
  const dateLte = new Date(`${horizonEndDate}T00:00:00.000Z`);

  const [groupCapRows, slices] = await Promise.all([
    client.mtoCapacityGroupDayCap.findMany({
      where: {
        creationEventId: pool.creationEventId,
        pickupLocalDate: { gte: dateGte, lte: dateLte },
      },
      select: { pickupLocalDate: true, committedUnits: true },
    }),
    client.batch.findMany({
      where: { sourceOfferingBatchId: { in: offeringIds } },
      select: sliceOrdersSelect,
    }),
  ]);

  return mergeGroupCommittedUnitsByDate({ groupCapRows, groupSlices: slices });
}
import type { Batch, PickupLocation } from "@prisma/client";

import { ACTIVE_BATCH_STATUSES } from "@/lib/pickup-location/active-batches";
import { prisma } from "@/lib/db";

export type AffectedBatchSummary = {
  id: string;
  status: Batch["status"];
  productId: string;
};

export async function findActiveBatchesForLocation(
  pickupLocationId: string,
): Promise<AffectedBatchSummary[]> {
  const rows = await prisma.batch.findMany({
    where: {
      pickupLocationId,
      status: { in: ACTIVE_BATCH_STATUSES },
    },
    select: { id: true, status: true, productId: true },
    orderBy: { openAt: "asc" },
  });
  return rows;
}

export async function countActiveProductsForLocations(
  locationIds: string[],
): Promise<Map<string, number>> {
  if (locationIds.length === 0) return new Map();
  const rows = await prisma.batch.groupBy({
    by: ["pickupLocationId", "productId"],
    where: {
      pickupLocationId: { in: locationIds },
      status: { in: ACTIVE_BATCH_STATUSES },
    },
  });
  const counts = new Map<string, number>();
  for (const row of rows) {
    counts.set(row.pickupLocationId, (counts.get(row.pickupLocationId) ?? 0) + 1);
  }
  return counts;
}

export async function getOwnedPickupLocation(
  id: string,
  producerId: string,
): Promise<PickupLocation | null> {
  return prisma.pickupLocation.findFirst({
    where: { id, producerId },
  });
}
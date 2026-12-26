import type { Prisma } from "@prisma/client";

import { findMtoGroupDayCapPoolInTx } from "@/lib/batch/mto-capacity-group-day-cap";
import { isMtoOfferingBatch } from "@/lib/batch/mto-slice";
import { isBatchAcceptingOrders } from "@/lib/batch/order-acceptance";
import { prisma } from "@/lib/db";

import { OrderServiceError } from "./order-errors";

export type RovingSiblingOfferingOption = {
  offeringBatchId: string;
  locationLabel: string | null;
  isCurrent: boolean;
};

export async function loadRovingSiblingOfferingOptions(
  creationEventId: string,
  currentOfferingBatchId: string,
): Promise<RovingSiblingOfferingOption[]> {
  const pool = await findMtoGroupDayCapPoolInTx(prisma, creationEventId);
  if (!pool) {
    return [];
  }

  const offerings = await prisma.batch.findMany({
    where: {
      creationEventId,
      mode: "made_to_order",
      sourceOfferingBatchId: null,
      archivedAt: null,
    },
    include: { pickupLocation: { select: { label: true } } },
    orderBy: { id: "asc" },
  });

  return offerings.filter((row) => isMtoOfferingBatch(row)).map((row) => ({
      offeringBatchId: row.id,
      locationLabel: row.pickupLocation.label,
      isCurrent: row.id === currentOfferingBatchId,
    }));
}

export async function assertRovingSiblingOfferingInTx(
  tx: Prisma.TransactionClient,
  creationEventId: string,
  currentOfferingBatchId: string,
  targetOfferingBatchId: string,
  now: Date,
): Promise<void> {
  if (targetOfferingBatchId === currentOfferingBatchId) {
    return;
  }

  const pool = await findMtoGroupDayCapPoolInTx(tx, creationEventId);
  if (!pool) {
    throw new OrderServiceError(
      "Pickup location can only be changed for roving made-to-order listings.",
      422,
    );
  }

  const target = await tx.batch.findUnique({
    where: { id: targetOfferingBatchId },
    select: {
      id: true,
      creationEventId: true,
      mode: true,
      sourceOfferingBatchId: true,
      status: true,
      paused: true,
      closeAt: true,
      openAt: true,
    },
  });

  if (!target || !isMtoOfferingBatch(target)) {
    throw new OrderServiceError("Offering not found", 404);
  }

  if (target.creationEventId !== creationEventId) {
    throw new OrderServiceError(
      "That pickup location is not in the same listing group.",
      422,
    );
  }

  if (
    !isBatchAcceptingOrders({
      status: target.status,
      paused: target.paused,
      closeAt: target.closeAt,
      openAt: target.openAt,
      now,
    })
  ) {
    throw new OrderServiceError(
      "That pickup location is not accepting orders.",
      422,
    );
  }
}
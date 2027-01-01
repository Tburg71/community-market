import type { Prisma } from "@prisma/client";

import { OrderServiceError } from "@/lib/order/order-errors";
import {
  MTO_PICKUP_DAY_CAPACITY_EXCEEDED_CODE,
  MTO_PICKUP_DAY_CAPACITY_EXCEEDED_MESSAGE,
} from "@/lib/order/mto-errors";

import type { Case3CapacityPool } from "./case3-pool";
import {
  effectiveCommittedUnitsForPickupDate,
  sumOrderQuantitiesForPickupLocalDate,
} from "./mto-day-cap";
import { lockMtoCapacityGroupDayCapForUpdate } from "./mto-day-cap-reservation";
import { case3MaterializedBatchWhere } from "./case3-pool";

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

async function loadCase3HandoffSlicesInTx(
  tx: Prisma.TransactionClient,
  creationEventId: string,
  pickupLocationId: string,
) {
  return tx.batch.findMany({
    where: {
      ...case3MaterializedBatchWhere(creationEventId),
      pickupLocationId,
    },
    select: sliceOrdersSelect,
  });
}

export async function incrementCase3DayCapCommittedUnits(
  tx: Prisma.TransactionClient,
  pool: Case3CapacityPool,
  pickupLocationId: string,
  pickupLocalDate: Date,
  quantity: number,
  usState: string,
): Promise<void> {
  if (pool.maxUnitsPerPickupDay == null) {
    return;
  }

  const pickupLocalDateKey = pickupLocalDate.toISOString().slice(0, 10);
  const locked = await lockMtoCapacityGroupDayCapForUpdate(
    tx,
    pool.creationEventId,
    pickupLocalDate,
  );

  const slices = await loadCase3HandoffSlicesInTx(
    tx,
    pool.creationEventId,
    pickupLocationId,
  );
  const orderQuantitySum = sumOrderQuantitiesForPickupLocalDate(
    slices,
    pickupLocalDateKey,
    usState,
  );
  const committedBefore = effectiveCommittedUnitsForPickupDate(
    locked.committedUnits,
    orderQuantitySum,
  );

  if (committedBefore + quantity > pool.maxUnitsPerPickupDay) {
    throw new OrderServiceError(MTO_PICKUP_DAY_CAPACITY_EXCEEDED_MESSAGE, 422, {
      code: MTO_PICKUP_DAY_CAPACITY_EXCEEDED_CODE,
      pickupLocalDate: pickupLocalDateKey,
    });
  }

  await tx.mtoCapacityGroupDayCap.update({
    where: {
      creationEventId_pickupLocalDate: {
        creationEventId: pool.creationEventId,
        pickupLocalDate,
      },
    },
    data: { committedUnits: { increment: quantity } },
  });
}

export async function releaseCase3DayCapCommittedUnits(
  tx: Prisma.TransactionClient,
  pool: Case3CapacityPool,
  pickupLocalDate: Date,
  quantity: number,
): Promise<void> {
  if (pool.maxUnitsPerPickupDay == null) {
    return;
  }

  const row = await tx.mtoCapacityGroupDayCap.findUnique({
    where: {
      creationEventId_pickupLocalDate: {
        creationEventId: pool.creationEventId,
        pickupLocalDate,
      },
    },
    select: { committedUnits: true },
  });
  if (!row) return;

  const next = Math.max(0, row.committedUnits - quantity);
  await tx.mtoCapacityGroupDayCap.update({
    where: {
      creationEventId_pickupLocalDate: {
        creationEventId: pool.creationEventId,
        pickupLocalDate,
      },
    },
    data: { committedUnits: next },
  });
}
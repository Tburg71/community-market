import type { Prisma } from "@prisma/client";

import { pickupWindowStart } from "@/lib/member/browse-catalog";

import {
  sumOrderQuantitiesForPickupLocalDate,
  effectiveCommittedUnitsForPickupDate,
} from "@/lib/batch/mto-day-cap";
import { pickupLocalDateFromWindowStart } from "@/lib/batch/mto-eligible-pickup-dates";
import {
  findMtoGroupDayCapPoolInTx,
  listMtoOfferingIdsInGroup,
  sumOrderQuantitiesForPickupLocalDateAcrossGroup,
  type MtoGroupDayCapPool,
  type MtoGroupSliceRow,
} from "@/lib/batch/mto-capacity-group-day-cap";
import { OrderServiceError } from "@/lib/order/order-errors";
import {
  MTO_PICKUP_DAY_CAPACITY_EXCEEDED_CODE,
  MTO_PICKUP_DAY_CAPACITY_EXCEEDED_MESSAGE,
} from "@/lib/order/mto-errors";

const offeringSliceOrdersSelect = {
  effectivePickupWindow: true,
  orders: {
    select: {
      status: true,
      items: { select: { quantity: true } },
    },
  },
} as const;

const groupSliceOrdersSelect = {
  effectivePickupWindow: true,
  orders: {
    select: {
      status: true,
      items: { select: { quantity: true } },
    },
  },
  pickupLocation: { select: { state: true } },
} as const;

type LockedDayCapRow = {
  committed_units: number;
};

export async function lockMtoOfferingDayCapForUpdate(
  tx: Prisma.TransactionClient,
  offeringBatchId: string,
  pickupLocalDate: Date,
): Promise<{ committedUnits: number }> {
  await tx.mtoOfferingDayCap.upsert({
    where: {
      offeringBatchId_pickupLocalDate: {
        offeringBatchId,
        pickupLocalDate,
      },
    },
    create: {
      offeringBatchId,
      pickupLocalDate,
      committedUnits: 0,
    },
    update: {},
  });

  const rows = await tx.$queryRaw<LockedDayCapRow[]>`
    SELECT committed_units
    FROM mto_offering_day_cap
    WHERE offering_batch_id = ${offeringBatchId}
      AND pickup_local_date = ${pickupLocalDate}
    FOR UPDATE
  `;

  const row = rows[0];
  if (!row) {
    throw new OrderServiceError("Could not reserve pickup day capacity.", 500);
  }

  return { committedUnits: row.committed_units };
}

export async function lockMtoCapacityGroupDayCapForUpdate(
  tx: Prisma.TransactionClient,
  creationEventId: string,
  pickupLocalDate: Date,
): Promise<{ committedUnits: number }> {
  await tx.mtoCapacityGroupDayCap.upsert({
    where: {
      creationEventId_pickupLocalDate: {
        creationEventId,
        pickupLocalDate,
      },
    },
    create: {
      creationEventId,
      pickupLocalDate,
      committedUnits: 0,
    },
    update: {},
  });

  const rows = await tx.$queryRaw<LockedDayCapRow[]>`
    SELECT committed_units
    FROM mto_capacity_group_day_cap
    WHERE creation_event_id = ${creationEventId}
      AND pickup_local_date = ${pickupLocalDate}
    FOR UPDATE
  `;

  const row = rows[0];
  if (!row) {
    throw new OrderServiceError("Could not reserve group pickup day capacity.", 500);
  }

  return { committedUnits: row.committed_units };
}

async function loadGroupSlicesInTx(
  tx: Prisma.TransactionClient,
  creationEventId: string,
): Promise<MtoGroupSliceRow[]> {
  const offeringIds = await listMtoOfferingIdsInGroup(tx, creationEventId);
  if (offeringIds.length === 0) {
    return [];
  }
  return tx.batch.findMany({
    where: { sourceOfferingBatchId: { in: offeringIds } },
    select: groupSliceOrdersSelect,
  });
}

async function incrementMtoGroupDayCapCommittedUnits(
  tx: Prisma.TransactionClient,
  pool: MtoGroupDayCapPool,
  pickupLocalDate: Date,
  quantity: number,
): Promise<void> {
  const pickupLocalDateKey = pickupLocalDate.toISOString().slice(0, 10);

  const locked = await lockMtoCapacityGroupDayCapForUpdate(
    tx,
    pool.creationEventId,
    pickupLocalDate,
  );

  const slices = await loadGroupSlicesInTx(tx, pool.creationEventId);
  const orderQuantitySum = sumOrderQuantitiesForPickupLocalDateAcrossGroup(
    slices,
    pickupLocalDateKey,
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
    data: {
      committedUnits: { increment: quantity },
    },
  });
}

export async function incrementMtoDayCapCommittedUnits(
  tx: Prisma.TransactionClient,
  offeringBatchId: string,
  pickupLocalDate: Date,
  quantity: number,
  maxUnitsPerPickupDay: number | null,
  usState: string,
  creationEventId: string | null,
): Promise<void> {
  const pool = await findMtoGroupDayCapPoolInTx(tx, creationEventId);
  if (pool) {
    await incrementMtoGroupDayCapCommittedUnits(tx, pool, pickupLocalDate, quantity);
    return;
  }

  if (maxUnitsPerPickupDay == null) {
    return;
  }

  const pickupLocalDateKey = pickupLocalDate.toISOString().slice(0, 10);

  const locked = await lockMtoOfferingDayCapForUpdate(
    tx,
    offeringBatchId,
    pickupLocalDate,
  );

  const slices = await tx.batch.findMany({
    where: { sourceOfferingBatchId: offeringBatchId },
    select: offeringSliceOrdersSelect,
  });
  const orderQuantitySum = sumOrderQuantitiesForPickupLocalDate(
    slices,
    pickupLocalDateKey,
    usState,
  );
  const committedBefore = effectiveCommittedUnitsForPickupDate(
    locked.committedUnits,
    orderQuantitySum,
  );

  if (committedBefore + quantity > maxUnitsPerPickupDay) {
    throw new OrderServiceError(MTO_PICKUP_DAY_CAPACITY_EXCEEDED_MESSAGE, 422, {
      code: MTO_PICKUP_DAY_CAPACITY_EXCEEDED_CODE,
      pickupLocalDate: pickupLocalDateKey,
    });
  }

  await tx.mtoOfferingDayCap.update({
    where: {
      offeringBatchId_pickupLocalDate: {
        offeringBatchId,
        pickupLocalDate,
      },
    },
    data: {
      committedUnits: { increment: quantity },
    },
  });
}

export async function resolveGroupCommittedForPickupDateInTx(
  tx: Prisma.TransactionClient,
  pool: MtoGroupDayCapPool,
  pickupLocalDate: string,
  pickupLocalDateDb: Date,
): Promise<number> {
  const locked = await lockMtoCapacityGroupDayCapForUpdate(
    tx,
    pool.creationEventId,
    pickupLocalDateDb,
  );
  const slices = await loadGroupSlicesInTx(tx, pool.creationEventId);
  const orderSum = sumOrderQuantitiesForPickupLocalDateAcrossGroup(
    slices,
    pickupLocalDate,
  );
  return effectiveCommittedUnitsForPickupDate(locked.committedUnits, orderSum);
}

async function decrementMtoGroupDayCapCommittedUnits(
  tx: Prisma.TransactionClient,
  pool: MtoGroupDayCapPool,
  pickupLocalDate: Date,
  quantity: number,
): Promise<void> {
  if (!Number.isInteger(quantity) || quantity < 1) {
    return;
  }

  const locked = await lockMtoCapacityGroupDayCapForUpdate(
    tx,
    pool.creationEventId,
    pickupLocalDate,
  );
  const next = Math.max(0, locked.committedUnits - quantity);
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

export async function decrementMtoDayCapCommittedUnits(
  tx: Prisma.TransactionClient,
  offeringBatchId: string,
  pickupLocalDate: Date,
  quantity: number,
  maxUnitsPerPickupDay: number | null,
  usState: string,
  creationEventId: string | null,
): Promise<void> {
  if (!Number.isInteger(quantity) || quantity < 1) {
    return;
  }

  const pool = await findMtoGroupDayCapPoolInTx(tx, creationEventId);
  if (pool) {
    await decrementMtoGroupDayCapCommittedUnits(tx, pool, pickupLocalDate, quantity);
    return;
  }

  if (maxUnitsPerPickupDay == null) {
    return;
  }

  const locked = await lockMtoOfferingDayCapForUpdate(
    tx,
    offeringBatchId,
    pickupLocalDate,
  );
  const next = Math.max(0, locked.committedUnits - quantity);
  await tx.mtoOfferingDayCap.update({
    where: {
      offeringBatchId_pickupLocalDate: {
        offeringBatchId,
        pickupLocalDate,
      },
    },
    data: { committedUnits: next },
  });
}

/** Release MTO per-pickup-day reservation for an order on a materialized slice batch. */
export async function releaseMtoDayCapForOrderBatch(
  tx: Prisma.TransactionClient,
  batchId: string,
  quantity: number,
): Promise<void> {
  if (!Number.isInteger(quantity) || quantity < 1) {
    return;
  }

  const slice = await tx.batch.findUnique({
    where: { id: batchId },
    select: {
      sourceOfferingBatchId: true,
      creationEventId: true,
      effectivePickupWindow: true,
      pickupLocation: { select: { state: true } },
    },
  });

  if (!slice) {
    return;
  }

  if (slice.sourceOfferingBatchId == null) {
    const case3Pool = await findMtoGroupDayCapPoolInTx(tx, slice.creationEventId);
    if (!case3Pool || !slice.effectivePickupWindow) {
      return;
    }
    const windowStartCase3 = pickupWindowStart(slice.effectivePickupWindow);
    if (!windowStartCase3) {
      return;
    }
    const pickupLocalDateCase3 = pickupLocalDateFromWindowStart(
      windowStartCase3,
      slice.pickupLocation.state,
    );
    const pickupLocalDateDbCase3 = new Date(
      `${pickupLocalDateCase3}T00:00:00.000Z`,
    );
    await decrementMtoGroupDayCapCommittedUnits(
      tx,
      case3Pool,
      pickupLocalDateDbCase3,
      quantity,
    );
    return;
  }

  const windowStart = pickupWindowStart(slice.effectivePickupWindow);
  if (!windowStart) {
    return;
  }

  const pickupLocalDate = pickupLocalDateFromWindowStart(
    windowStart,
    slice.pickupLocation.state,
  );
  const pickupLocalDateDb = new Date(`${pickupLocalDate}T00:00:00.000Z`);

  const offering = await tx.batch.findUnique({
    where: { id: slice.sourceOfferingBatchId },
    select: {
      id: true,
      maxUnitsPerPickupDay: true,
      creationEventId: true,
      pickupLocation: { select: { state: true } },
    },
  });

  if (!offering) {
    return;
  }

  const groupPool = await findMtoGroupDayCapPoolInTx(tx, offering.creationEventId);
  const maxUnitsPerPickupDay =
    groupPool?.maxUnitsPerPickupDay ?? offering.maxUnitsPerPickupDay;

  await decrementMtoDayCapCommittedUnits(
    tx,
    offering.id,
    pickupLocalDateDb,
    quantity,
    maxUnitsPerPickupDay,
    offering.pickupLocation.state,
    offering.creationEventId,
  );
}
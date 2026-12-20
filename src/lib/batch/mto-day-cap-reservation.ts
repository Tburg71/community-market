import type { Prisma } from "@prisma/client";

import { OrderServiceError } from "@/lib/order/order-errors";
import {
  MTO_PICKUP_DAY_CAPACITY_EXCEEDED_CODE,
  MTO_PICKUP_DAY_CAPACITY_EXCEEDED_MESSAGE,
} from "@/lib/order/mto-errors";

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

export async function incrementMtoDayCapCommittedUnits(
  tx: Prisma.TransactionClient,
  offeringBatchId: string,
  pickupLocalDate: Date,
  quantity: number,
  maxUnitsPerPickupDay: number | null,
): Promise<void> {
  if (maxUnitsPerPickupDay == null) {
    return;
  }

  const locked = await lockMtoOfferingDayCapForUpdate(
    tx,
    offeringBatchId,
    pickupLocalDate,
  );

  if (locked.committedUnits + quantity > maxUnitsPerPickupDay) {
    throw new OrderServiceError(MTO_PICKUP_DAY_CAPACITY_EXCEEDED_MESSAGE, 422, {
      code: MTO_PICKUP_DAY_CAPACITY_EXCEEDED_CODE,
      pickupLocalDate: pickupLocalDate.toISOString().slice(0, 10),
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
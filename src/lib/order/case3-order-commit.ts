import type { Prisma } from "@prisma/client";

import { mtoPickupDateErrorFromDisabledReason } from "./mto-errors";
import { OrderServiceError } from "./order-errors";
import { findOrCreateCase3HandoffBatch } from "@/lib/batch/case3-handoff-batch";
import {
  findCase3Pool,
  findCase3PoolInTx,
  lockCase3PoolForUpdate,
} from "@/lib/batch/case3-pool";
import { incrementCase3DayCapCommittedUnits } from "@/lib/batch/case3-day-cap";
import { lockBatchRowForUpdate } from "@/lib/batch/stock-reservation";
import { isBatchAcceptingOrders } from "@/lib/batch/order-acceptance";
import {
  computeMtoEarliestPickupDate,
  evaluateMtoPickupDate,
  resolveMaxPickupDaysAhead,
} from "@/lib/batch/mto-eligible-pickup-dates";
import { addCalendarDaysYmd } from "@/lib/batch/multi-batch-dates";
import { timezoneForUsState } from "@/lib/batch/state-timezone";
import { parsePickupHoursJson } from "@/lib/pickup-location/validation";
import { BATCH_SOLD_OUT_MESSAGE } from "@/lib/batch/types";
import { pickupWindowStart } from "@/lib/member/browse-catalog";
import {
  effectiveCommittedUnitsForPickupDate,
  sumOrderQuantitiesForPickupLocalDate,
} from "@/lib/batch/mto-day-cap";
import { lockMtoCapacityGroupDayCapForUpdate } from "@/lib/batch/mto-day-cap-reservation";
import { case3MaterializedBatchWhere } from "@/lib/batch/case3-pool";

import { batchHasActiveBids } from "./active-bids";

export type Case3AnchorWithRelations = Prisma.BatchGetPayload<{
  include: {
    product: {
      include: {
        channels: true;
        producer: { include: { producerDeliveryConfig: true } };
      };
    };
    pickupLocation: true;
  };
}>;

export function isCase3AnchorBatchRow(
  batch: Pick<
    Case3AnchorWithRelations,
    "mode" | "sourceOfferingBatchId" | "effectivePickupWindow"
  >,
): boolean {
  return (
    batch.mode === "batch" &&
    batch.sourceOfferingBatchId == null &&
    pickupWindowStart(batch.effectivePickupWindow) == null
  );
}

export async function loadCase3PoolForAnchorBatchId(
  anchorBatchId: string,
): Promise<{ anchor: Case3AnchorWithRelations; pool: NonNullable<Awaited<ReturnType<typeof findCase3PoolInTx>>> } | null> {
  const { prisma } = await import("@/lib/db");
  const anchor = await prisma.batch.findUnique({
    where: { id: anchorBatchId },
    include: {
      product: {
        include: {
          channels: true,
          producer: { include: { producerDeliveryConfig: true } },
        },
      },
      pickupLocation: true,
    },
  });
  if (!anchor || !isCase3AnchorBatchRow(anchor)) {
    return null;
  }
  const pool = await findCase3Pool(anchor.creationEventId);
  if (!pool) {
    return null;
  }
  return { anchor, pool };
}

export async function lockAndValidateCase3AnchorInTx(
  tx: Prisma.TransactionClient,
  anchorId: string,
  pickupLocalDate: string,
  quantity: number,
  now: Date,
): Promise<{ anchor: Case3AnchorWithRelations; listingCloseAt: Date }> {
  const locked = await lockBatchRowForUpdate(tx, anchorId);
  if (!locked) {
    throw new OrderServiceError("Batch not found", 404);
  }

  const anchor = await tx.batch.findUnique({
    where: { id: anchorId },
    include: {
      product: {
        include: {
          channels: true,
          producer: { include: { producerDeliveryConfig: true } },
        },
      },
      pickupLocation: true,
    },
  });

  if (!anchor || !isCase3AnchorBatchRow(anchor)) {
    throw new OrderServiceError("Batch not found", 404);
  }

  const poolRow = await lockCase3PoolForUpdate(tx, anchor.creationEventId);
  if (!poolRow) {
    throw new OrderServiceError("Batch not found", 404);
  }

  if (
    poolRow.production_quantity == null ||
    poolRow.available_quantity == null ||
    poolRow.lead_time_days !== 0
  ) {
    throw new OrderServiceError("Listing configuration is invalid.", 422);
  }

  if (
    !isBatchAcceptingOrders({
      status: anchor.status,
      paused: anchor.paused,
      closeAt: anchor.closeAt,
      openAt: anchor.openAt,
      now,
    })
  ) {
    throw new OrderServiceError("This listing is not accepting orders.", 422);
  }

  if (quantity > poolRow.available_quantity) {
    throw new OrderServiceError(BATCH_SOLD_OUT_MESSAGE, 409);
  }

  const systemConfig = await tx.systemConfig.findUnique({
    where: { id: 1 },
    select: { mtoMaxPickupDaysAhead: true },
  });
  const systemHorizon = systemConfig?.mtoMaxPickupDaysAhead ?? 60;
  const maxPickupDaysAhead = resolveMaxPickupDaysAhead(
    poolRow.max_pickup_days_ahead,
    systemHorizon,
  );
  const maxUnitsPerPickupDay = poolRow.max_units_per_pickup_day;

  const usState = anchor.pickupLocation.state;
  const timeZone = timezoneForUsState(usState);
  const earliestDate = computeMtoEarliestPickupDate(now, 0, timeZone);
  const horizonEndDate = addCalendarDaysYmd(earliestDate, maxPickupDaysAhead);

  const pickupHours = parsePickupHoursJson(anchor.pickupLocation.pickupHours);
  if (!pickupHours?.length) {
    throw new OrderServiceError(
      "Pickup location has no hours configured.",
      422,
    );
  }

  let committedUnits = 0;
  if (maxUnitsPerPickupDay != null) {
    const pickupLocalDateDb = new Date(`${pickupLocalDate}T00:00:00.000Z`);
    const lockedCap = await lockMtoCapacityGroupDayCapForUpdate(
      tx,
      anchor.creationEventId,
      pickupLocalDateDb,
    );
    const slices = await tx.batch.findMany({
      where: {
        ...case3MaterializedBatchWhere(anchor.creationEventId),
        pickupLocationId: anchor.pickupLocationId,
      },
      select: {
        effectivePickupWindow: true,
        orders: {
          select: {
            status: true,
            items: { select: { quantity: true } },
          },
        },
        pickupLocation: { select: { state: true } },
      },
    });
    const orderSum = sumOrderQuantitiesForPickupLocalDate(
      slices,
      pickupLocalDate,
      usState,
    );
    committedUnits = effectiveCommittedUnitsForPickupDate(
      lockedCap.committedUnits,
      orderSum,
    );
  }

  const verdict = evaluateMtoPickupDate(pickupLocalDate, {
    now,
    leadTimeDays: 0,
    maxPickupDaysAhead,
    maxUnitsPerPickupDay,
    availableQuantity: poolRow.available_quantity,
    pickupHours,
    usState,
    quantity,
    earliestDate,
    horizonEndDate,
    committedUnits,
  });
  if (!verdict.eligible) {
    const { message, code } = mtoPickupDateErrorFromDisabledReason(
      verdict.reason ?? "ineligible",
    );
    throw new OrderServiceError(message, 422, {
      code,
      pickupLocalDate,
      reason: verdict.reason,
    });
  }

  const listingCloseAt =
    poolRow.listing_close_ts ??
    anchor.closeAt;

  return { anchor, listingCloseAt };
}

export async function reserveCase3PoolAndMaterializeHandoff(
  tx: Prisma.TransactionClient,
  anchor: Case3AnchorWithRelations,
  pickupLocalDate: string,
  quantity: number,
  listingCloseAt: Date,
  now: Date,
): Promise<string> {
  const poolRow = await lockCase3PoolForUpdate(tx, anchor.creationEventId);
  if (!poolRow || poolRow.available_quantity == null) {
    throw new OrderServiceError(BATCH_SOLD_OUT_MESSAGE, 409);
  }
  if (quantity > poolRow.available_quantity) {
    throw new OrderServiceError(BATCH_SOLD_OUT_MESSAGE, 409);
  }

  await tx.batchCapacityPool.update({
    where: { creationEventId: anchor.creationEventId },
    data: { availableQuantity: poolRow.available_quantity - quantity },
  });

  const pool = await findCase3PoolInTx(tx, anchor.creationEventId);
  if (!pool) {
    throw new OrderServiceError("Listing configuration is invalid.", 422);
  }

  const pickupLocalDateDb = new Date(`${pickupLocalDate}T00:00:00.000Z`);
  await incrementCase3DayCapCommittedUnits(
    tx,
    pool,
    anchor.pickupLocationId,
    pickupLocalDateDb,
    quantity,
    anchor.pickupLocation.state,
  );

  const handoffBatchId = await findOrCreateCase3HandoffBatch(
    tx,
    anchor,
    listingCloseAt,
    pickupLocalDate,
    now,
  );

  if (await batchHasActiveBids(tx, handoffBatchId)) {
    throw new OrderServiceError(
      "A bid is in progress for this pickup date.",
      409,
    );
  }

  return handoffBatchId;
}
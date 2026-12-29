import type { Prisma } from "@prisma/client";

import {
  effectiveCommittedUnitsForPickupDate,
  mergeCommittedUnitsByDate,
  sumOrderQuantitiesForPickupLocalDate,
} from "@/lib/batch/mto-day-cap";
import {
  findMtoGroupDayCapPoolInTx,
  loadGroupCommittedUnitsByDate,
} from "@/lib/batch/mto-capacity-group-day-cap";
import {
  incrementMtoDayCapCommittedUnits,
  lockMtoOfferingDayCapForUpdate,
  resolveGroupCommittedForPickupDateInTx,
} from "@/lib/batch/mto-day-cap-reservation";
import {
  computeMtoEarliestPickupDate,
  evaluateMtoPickupDate,
  resolveMaxPickupDaysAhead,
} from "@/lib/batch/mto-eligible-pickup-dates";
import { addCalendarDaysYmd } from "@/lib/batch/multi-batch-dates";
import { findOrCreateMtoSliceBatch, isMtoOfferingBatch } from "@/lib/batch/mto-slice";
import { lockBatchRowForUpdate } from "@/lib/batch/stock-reservation";
import { timezoneForUsState } from "@/lib/batch/state-timezone";
import { isBatchAcceptingOrders } from "@/lib/batch/order-acceptance";
import { prisma } from "@/lib/db";
import { parsePickupHoursJson } from "@/lib/pickup-location/validation";

import { batchHasActiveBids } from "./active-bids";
import { OrderServiceError } from "./order-errors";
import {
  MTO_OFFERING_NOT_ACCEPTING_CODE,
  MTO_PICKUP_LOCAL_DATE_REQUIRED_MESSAGE,
  MTO_PICKUP_LOCAL_DATE_REQUIRED_CODE,
  mtoPickupDateErrorFromDisabledReason,
} from "./mto-errors";

const PICKUP_LOCAL_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

export function parsePickupLocalDateParam(value: string | null | undefined): string | null {
  if (value == null || value.trim() === "") return null;
  const trimmed = value.trim();
  if (!PICKUP_LOCAL_DATE_RE.test(trimmed)) return null;
  return trimmed;
}

export function resolveOfferingBatchId(body: {
  batchId: string;
  offeringBatchId?: string | null;
}): string {
  return body.offeringBatchId?.trim() || body.batchId;
}

export type MtoOfferingWithRelations = Prisma.BatchGetPayload<{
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

async function loadCommittedUnitsForOfferingInTx(
  tx: Prisma.TransactionClient,
  offering: MtoOfferingWithRelations,
  earliestDate: string,
  horizonEndDate: string,
): Promise<{
  committedUnitsByDate: Map<string, number>;
  slices: Array<{
    effectivePickupWindow: unknown;
    orders: Array<{
      status: string;
      items: Array<{ quantity: number }>;
    }>;
  }>;
}> {
  const usState = offering.pickupLocation.state;
  const [capRows, slices] = await Promise.all([
    tx.mtoOfferingDayCap.findMany({
      where: {
        offeringBatchId: offering.id,
        pickupLocalDate: {
          gte: new Date(`${earliestDate}T00:00:00.000Z`),
          lte: new Date(`${horizonEndDate}T00:00:00.000Z`),
        },
      },
      select: { pickupLocalDate: true, committedUnits: true },
    }),
    tx.batch.findMany({
      where: { sourceOfferingBatchId: offering.id },
      select: {
        effectivePickupWindow: true,
        orders: {
          select: {
            status: true,
            items: { select: { quantity: true } },
          },
        },
      },
    }),
  ]);

  return {
    committedUnitsByDate: mergeCommittedUnitsByDate({
      capRows,
      materializedSlices: slices,
      usState,
    }),
    slices,
  };
}

export async function assertMtoPickupDateEligible(input: {
  offering: MtoOfferingWithRelations;
  pickupLocalDate: string;
  quantity: number;
  now: Date;
  systemMtoMaxPickupDaysAhead: number;
  committedUnitsByDate: ReadonlyMap<string, number>;
  maxUnitsPerPickupDay: number | null;
}): Promise<void> {
  const {
    offering,
    pickupLocalDate,
    quantity,
    now,
    systemMtoMaxPickupDaysAhead,
    maxUnitsPerPickupDay,
  } = input;
  const pickupHours = parsePickupHoursJson(offering.pickupLocation.pickupHours);
  if (!pickupHours?.length) {
    throw new OrderServiceError(
      "Pickup location has no hours configured.",
      422,
    );
  }

  const leadTimeDays = offering.leadTimeDays;
  if (leadTimeDays == null) {
    throw new OrderServiceError("Not an MTO offering.", 404);
  }

  const timeZone = timezoneForUsState(offering.pickupLocation.state);
  const earliestDate = computeMtoEarliestPickupDate(now, leadTimeDays, timeZone);
  const maxPickupDaysAhead = resolveMaxPickupDaysAhead(
    offering.maxPickupDaysAhead,
    systemMtoMaxPickupDaysAhead,
  );
  const horizonEndDate = addCalendarDaysYmd(earliestDate, maxPickupDaysAhead);
  const committedUnits =
    input.committedUnitsByDate.get(pickupLocalDate) ?? 0;

  const verdict = evaluateMtoPickupDate(pickupLocalDate, {
    now,
    leadTimeDays,
    maxPickupDaysAhead,
    maxUnitsPerPickupDay,
    availableQuantity: null,
    pickupHours,
    usState: offering.pickupLocation.state,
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
}

export async function lockAndValidateMtoOfferingInTx(
  tx: Prisma.TransactionClient,
  offeringId: string,
  pickupLocalDate: string,
  quantity: number,
  now: Date,
): Promise<MtoOfferingWithRelations> {
  const locked = await lockBatchRowForUpdate(tx, offeringId);
  if (!locked) {
    throw new OrderServiceError("Offering not found", 404);
  }

  const offering = await tx.batch.findUnique({
    where: { id: offeringId },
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

  if (!offering || !isMtoOfferingBatch(offering)) {
    throw new OrderServiceError("Offering not found", 404);
  }

  if (
    !isBatchAcceptingOrders({
      status: offering.status,
      paused: offering.paused,
      closeAt: offering.closeAt,
      openAt: offering.openAt,
      now,
    })
  ) {
    throw new OrderServiceError(
      "This offering is not accepting orders.",
      422,
      { code: MTO_OFFERING_NOT_ACCEPTING_CODE },
    );
  }

  const systemConfig = await tx.systemConfig.findUnique({
    where: { id: 1 },
    select: { mtoMaxPickupDaysAhead: true },
  });
  const systemHorizon = systemConfig?.mtoMaxPickupDaysAhead ?? 60;

  const leadTimeDays = offering.leadTimeDays;
  if (leadTimeDays == null) {
    throw new OrderServiceError("Not an MTO offering.", 404);
  }

  const timeZone = timezoneForUsState(offering.pickupLocation.state);
  const earliestDate = computeMtoEarliestPickupDate(now, leadTimeDays, timeZone);
  const maxPickupDaysAhead = resolveMaxPickupDaysAhead(
    offering.maxPickupDaysAhead,
    systemHorizon,
  );
  const horizonEndDate = addCalendarDaysYmd(earliestDate, maxPickupDaysAhead);

  const groupPool = await findMtoGroupDayCapPoolInTx(tx, offering.creationEventId);
  const maxUnitsPerPickupDay =
    groupPool?.maxUnitsPerPickupDay ?? offering.maxUnitsPerPickupDay;

  const loadedOfferingCaps = groupPool
    ? null
    : await loadCommittedUnitsForOfferingInTx(
        tx,
        offering,
        earliestDate,
        horizonEndDate,
      );

  let committedUnitsByDate: Map<string, number>;
  if (groupPool) {
    committedUnitsByDate = await loadGroupCommittedUnitsByDate(
      tx,
      groupPool,
      earliestDate,
      horizonEndDate,
    );
  } else {
    committedUnitsByDate = loadedOfferingCaps!.committedUnitsByDate;
  }

  if (maxUnitsPerPickupDay != null) {
    const pickupLocalDateDb = new Date(`${pickupLocalDate}T00:00:00.000Z`);
    if (groupPool) {
      committedUnitsByDate.set(
        pickupLocalDate,
        await resolveGroupCommittedForPickupDateInTx(
          tx,
          groupPool,
          pickupLocalDate,
          pickupLocalDateDb,
        ),
      );
    } else {
      const lockedCap = await lockMtoOfferingDayCapForUpdate(
        tx,
        offering.id,
        pickupLocalDateDb,
      );
      const orderSum = sumOrderQuantitiesForPickupLocalDate(
        loadedOfferingCaps!.slices,
        pickupLocalDate,
        offering.pickupLocation.state,
      );
      committedUnitsByDate.set(
        pickupLocalDate,
        effectiveCommittedUnitsForPickupDate(
          lockedCap.committedUnits,
          orderSum,
        ),
      );
    }
  }

  await assertMtoPickupDateEligible({
    offering,
    pickupLocalDate,
    quantity,
    now,
    systemMtoMaxPickupDaysAhead: systemHorizon,
    committedUnitsByDate,
    maxUnitsPerPickupDay,
  });

  return offering;
}

export async function materializeMtoSliceAndReserve(
  tx: Prisma.TransactionClient,
  offering: MtoOfferingWithRelations,
  pickupLocalDate: string,
  quantity: number,
  now: Date,
): Promise<string> {
  const pickupLocalDateDb = new Date(`${pickupLocalDate}T00:00:00.000Z`);

  await incrementMtoDayCapCommittedUnits(
    tx,
    offering.id,
    pickupLocalDateDb,
    quantity,
    offering.maxUnitsPerPickupDay,
    offering.pickupLocation.state,
    offering.creationEventId,
  );

  const sliceBatchId = await findOrCreateMtoSliceBatch(
    tx,
    offering,
    pickupLocalDate,
    now,
  );

  if (await batchHasActiveBids(tx, sliceBatchId)) {
    throw new OrderServiceError(
      "A bid is in progress for this pickup date.",
      409,
    );
  }

  return sliceBatchId;
}

export async function loadOfferingForMtoOrder(
  offeringBatchId: string,
): Promise<MtoOfferingWithRelations | null> {
  const offering = await prisma.batch.findUnique({
    where: { id: offeringBatchId },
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
  if (!offering || !isMtoOfferingBatch(offering)) {
    return null;
  }
  return offering;
}

export function requireMtoPickupLocalDate(
  pickupLocalDate: string | null | undefined,
): string {
  const parsed = parsePickupLocalDateParam(pickupLocalDate);
  if (!parsed) {
    throw new OrderServiceError(MTO_PICKUP_LOCAL_DATE_REQUIRED_MESSAGE, 422, {
      code: MTO_PICKUP_LOCAL_DATE_REQUIRED_CODE,
      pickupLocalDate: "Required YYYY-MM-DD pickup date.",
    });
  }
  return parsed;
}
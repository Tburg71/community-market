import type { Batch, PickupLocation, Product } from "@prisma/client";

import { prisma } from "@/lib/db";
import { parsePickupHoursJson } from "@/lib/pickup-location/validation";
import { findCase3Pool } from "./case3-pool";
import { isBatchAcceptingOrders } from "./order-acceptance";
import {
  computeMtoEligiblePickupDates,
  computeMtoEarliestPickupDate,
  MTO_DISABLED_POOL_SOLD_OUT,
  resolveMaxPickupDaysAhead,
  type MtoEligiblePickupDatesComputed,
} from "./mto-eligible-pickup-dates";
import { addCalendarDaysYmd } from "./multi-batch-dates";
import { timezoneForUsState } from "./state-timezone";
import { mergeGroupCommittedUnitsByDate } from "./mto-capacity-group-day-cap";
import { case3MaterializedBatchWhere } from "./case3-pool";

export type Case3EligiblePickupDatesPayload = MtoEligiblePickupDatesComputed & {
  anchorBatchId: string;
  quantity: number;
  maxPickupDaysAhead: number;
};

export type Case3EligiblePickupDatesResult =
  | { kind: "ok"; data: Case3EligiblePickupDatesPayload }
  | { kind: "not_found" }
  | { kind: "validation"; message: string }
  | { kind: "not_accepting"; message: string };

type AnchorRow = Batch & {
  product: Product;
  pickupLocation: PickupLocation;
};

async function loadCase3HandoffSlices(
  creationEventId: string,
  pickupLocationId: string,
) {
  return prisma.batch.findMany({
    where: {
      ...case3MaterializedBatchWhere(creationEventId),
      pickupLocationId,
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
}

async function loadCase3CommittedUnitsByDate(
  pool: NonNullable<Awaited<ReturnType<typeof findCase3Pool>>>,
  anchor: AnchorRow,
  earliestDate: string,
  horizonEndDate: string,
): Promise<Map<string, number>> {
  const dateGte = new Date(`${earliestDate}T00:00:00.000Z`);
  const dateLte = new Date(`${horizonEndDate}T00:00:00.000Z`);

  const [groupCapRows, slices] = await Promise.all([
    prisma.mtoCapacityGroupDayCap.findMany({
      where: {
        creationEventId: pool.creationEventId,
        pickupLocalDate: { gte: dateGte, lte: dateLte },
      },
      select: { pickupLocalDate: true, committedUnits: true },
    }),
    loadCase3HandoffSlices(pool.creationEventId, anchor.pickupLocationId),
  ]);

  return mergeGroupCommittedUnitsByDate({ groupCapRows, groupSlices: slices });
}

export async function loadCase3EligiblePickupDatesByAnchorBatchId(
  anchorBatchId: string,
  quantity: number,
  now: Date = new Date(),
): Promise<Case3EligiblePickupDatesResult> {
  const anchor = await prisma.batch.findUnique({
    where: { id: anchorBatchId },
    include: {
      product: true,
      pickupLocation: true,
    },
  });

  if (!anchor) {
    return { kind: "not_found" };
  }

  const pool = await findCase3Pool(anchor.creationEventId);
  if (!pool) {
    return { kind: "not_found" };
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
    return {
      kind: "not_accepting",
      message: "This listing is not accepting orders.",
    };
  }

  if (quantity < 1 || pool.availableQuantity < quantity) {
    return {
      kind: "ok",
      data: {
        anchorBatchId: anchor.id,
        quantity,
        earliestDate: computeMtoEarliestPickupDate(
          now,
          0,
          timezoneForUsState(anchor.pickupLocation.state),
        ),
        horizonEndDate: computeMtoEarliestPickupDate(
          now,
          0,
          timezoneForUsState(anchor.pickupLocation.state),
        ),
        defaultDate: null,
        eligibleDates: [],
        disabledReasons: { _global: MTO_DISABLED_POOL_SOLD_OUT },
        maxPickupDaysAhead: 0,
      },
    };
  }

  const pickupHours = parsePickupHoursJson(anchor.pickupLocation.pickupHours);
  if (!pickupHours?.length) {
    return { kind: "validation", message: "Pickup location has no hours configured." };
  }

  const systemConfig = await prisma.systemConfig.findUnique({
    where: { id: 1 },
    select: { mtoMaxPickupDaysAhead: true },
  });
  const systemHorizon = systemConfig?.mtoMaxPickupDaysAhead ?? 60;
  const maxPickupDaysAhead = resolveMaxPickupDaysAhead(
    pool.maxPickupDaysAhead,
    systemHorizon,
  );

  const usState = anchor.pickupLocation.state;
  const timeZone = timezoneForUsState(usState);
  const earliestDate = computeMtoEarliestPickupDate(now, 0, timeZone);
  const horizonEndDate = addCalendarDaysYmd(earliestDate, maxPickupDaysAhead);

  const committedUnitsByDate = await loadCase3CommittedUnitsByDate(
    pool,
    anchor,
    earliestDate,
    horizonEndDate,
  );

  const computed = computeMtoEligiblePickupDates({
    now,
    leadTimeDays: 0,
    maxPickupDaysAhead,
    maxUnitsPerPickupDay: pool.maxUnitsPerPickupDay,
    availableQuantity: pool.availableQuantity,
    pickupHours,
    usState,
    quantity,
    committedUnitsByDate,
  });

  return {
    kind: "ok",
    data: {
      ...computed,
      anchorBatchId: anchor.id,
      quantity,
      maxPickupDaysAhead,
    },
  };
}

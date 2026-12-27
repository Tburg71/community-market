import type { Batch, Product, PickupLocation } from "@prisma/client";

import { prisma } from "@/lib/db";
import { parsePickupHoursJson } from "@/lib/pickup-location/validation";

import { isBatchAcceptingOrders } from "./order-acceptance";
import {
  computeMtoEligiblePickupDates,
  computeMtoEarliestPickupDate,
  pickupLocalDateFromWindowStart,
  resolveMaxPickupDaysAhead,
  type MtoEligiblePickupDatesComputed,
} from "./mto-eligible-pickup-dates";
import {
  committedUnitsExcludingOrderHold,
  mergeCommittedUnitsByDate,
} from "./mto-day-cap";
import { pickupWindowStart } from "@/lib/member/browse-catalog";
import {
  findMtoGroupDayCapPool,
  loadGroupCommittedUnitsByDate,
} from "./mto-capacity-group-day-cap";
import {
  computeMtoDynamicSchedulableCapacity,
  type MtoDynamicSchedulableCapacity,
} from "./mto-dynamic-capacity";
import { addCalendarDaysYmd } from "./multi-batch-dates";
import { timezoneForUsState } from "./state-timezone";

export type MtoEligiblePickupDatesPayload = MtoEligiblePickupDatesComputed & {
  offeringBatchId: string;
  quantity: number;
  maxPickupDaysAhead: number;
};

export type MtoEligiblePickupDatesResult =
  | { kind: "ok"; data: MtoEligiblePickupDatesPayload }
  | { kind: "not_found" }
  | { kind: "validation"; message: string }
  | { kind: "not_accepting"; message: string };

export type MtoEligiblePickupDatesOptions = {
  /** Member editing an existing order — subtract their current hold from day-cap counts. */
  excludeOrderId?: string;
  memberId?: string;
};

type OrderHoldExclusion = {
  pickupLocalDate: string;
  quantity: number;
  sourceOfferingBatchId: string;
  creationEventId: string;
};

async function loadOrderHoldExclusion(
  memberId: string,
  excludeOrderId: string,
): Promise<OrderHoldExclusion | null> {
  const order = await prisma.order.findFirst({
    where: { id: excludeOrderId, memberId },
    select: {
      status: true,
      items: { select: { quantity: true } },
      batch: {
        select: {
          mode: true,
          creationEventId: true,
          sourceOfferingBatchId: true,
          effectivePickupWindow: true,
          pickupLocation: { select: { state: true } },
        },
      },
    },
  });
  if (!order || order.status === "cancelled") {
    return null;
  }
  const batch = order.batch;
  if (
    !batch ||
    batch.mode !== "made_to_order" ||
    batch.sourceOfferingBatchId == null
  ) {
    return null;
  }
  const start = pickupWindowStart(batch.effectivePickupWindow);
  if (!start) {
    return null;
  }
  const pickupLocalDate = pickupLocalDateFromWindowStart(
    start,
    batch.pickupLocation.state,
  );
  const quantity = order.items.reduce((sum, row) => sum + row.quantity, 0);
  if (quantity < 1) {
    return null;
  }
  return {
    pickupLocalDate,
    quantity,
    sourceOfferingBatchId: batch.sourceOfferingBatchId,
    creationEventId: batch.creationEventId,
  };
}

export function shouldApplyOrderHoldExclusion(
  exclusion: OrderHoldExclusion,
  offering: Pick<Batch, "id" | "creationEventId">,
  hasGroupDayCapPool: boolean,
): boolean {
  if (exclusion.sourceOfferingBatchId === offering.id) {
    return true;
  }
  return (
    hasGroupDayCapPool && exclusion.creationEventId === offering.creationEventId
  );
}

type OfferingRow = Batch & {
  product: Product;
  pickupLocation: PickupLocation;
};

const offeringInclude = {
  product: true,
  pickupLocation: true,
} as const;

function assertMtoOffering(
  batch: Batch | null,
): batch is Batch & { leadTimeDays: number } {
  if (!batch) return false;
  if (batch.mode !== "made_to_order") return false;
  if (batch.sourceOfferingBatchId != null) return false;
  if (batch.archivedAt != null) return false;
  if (batch.leadTimeDays == null) return false;
  return true;
}

async function loadCommittedUnits(
  offering: Batch,
  earliestDate: string,
  horizonEndDate: string,
  usState: string,
): Promise<Map<string, number>> {
  const groupPool = await findMtoGroupDayCapPool(offering.creationEventId);
  if (groupPool) {
    return loadGroupCommittedUnitsByDate(
      prisma,
      groupPool,
      earliestDate,
      horizonEndDate,
    );
  }

  const [capRows, slices] = await Promise.all([
    prisma.mtoOfferingDayCap.findMany({
      where: {
        offeringBatchId: offering.id,
        pickupLocalDate: {
          gte: new Date(`${earliestDate}T00:00:00.000Z`),
          lte: new Date(`${horizonEndDate}T00:00:00.000Z`),
        },
      },
      select: { pickupLocalDate: true, committedUnits: true },
    }),
    prisma.batch.findMany({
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

  return mergeCommittedUnitsByDate({
    capRows,
    materializedSlices: slices,
    usState,
  });
}

async function computeForOffering(
  offering: OfferingRow,
  quantity: number,
  now: Date,
  options?: MtoEligiblePickupDatesOptions,
): Promise<MtoEligiblePickupDatesResult> {
  if (offering.product.status !== "active") {
    return { kind: "not_found" };
  }

  const pickupHours = parsePickupHoursJson(offering.pickupLocation.pickupHours);
  if (!pickupHours?.length) {
    return {
      kind: "validation",
      message: "Pickup location has no hours configured.",
    };
  }

  if (!Number.isInteger(quantity) || quantity < 1) {
    return { kind: "validation", message: "quantity must be a positive integer." };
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
    return {
      kind: "not_accepting",
      message: "This offering is not accepting orders.",
    };
  }

  const systemConfig = await prisma.systemConfig.findUnique({
    where: { id: 1 },
    select: { mtoMaxPickupDaysAhead: true },
  });
  const systemHorizon = systemConfig?.mtoMaxPickupDaysAhead ?? 60;
  const maxPickupDaysAhead = resolveMaxPickupDaysAhead(
    offering.maxPickupDaysAhead,
    systemHorizon,
  );

  const leadTimeDays = offering.leadTimeDays;
  if (leadTimeDays == null) {
    return { kind: "not_found" };
  }

  const timeZone = timezoneForUsState(offering.pickupLocation.state);
  const earliestDate = computeMtoEarliestPickupDate(now, leadTimeDays, timeZone);
  const horizonEndDate = addCalendarDaysYmd(earliestDate, maxPickupDaysAhead);

  const groupPool = await findMtoGroupDayCapPool(offering.creationEventId);
  const maxUnitsPerPickupDay =
    groupPool?.maxUnitsPerPickupDay ?? offering.maxUnitsPerPickupDay;

  let committedUnitsByDate = await loadCommittedUnits(
    offering,
    earliestDate,
    horizonEndDate,
    offering.pickupLocation.state,
  );

  if (options?.excludeOrderId && options.memberId) {
    const exclusion = await loadOrderHoldExclusion(
      options.memberId,
      options.excludeOrderId,
    );
    if (
      exclusion &&
      shouldApplyOrderHoldExclusion(exclusion, offering, groupPool != null)
    ) {
      committedUnitsByDate = committedUnitsExcludingOrderHold(
        committedUnitsByDate,
        exclusion,
      );
    }
  }

  const computed = computeMtoEligiblePickupDates({
    now,
    leadTimeDays,
    maxPickupDaysAhead,
    maxUnitsPerPickupDay,
    availableQuantity: null,
    pickupHours,
    usState: offering.pickupLocation.state,
    quantity,
    committedUnitsByDate,
  });

  return {
    kind: "ok",
    data: {
      offeringBatchId: offering.id,
      quantity,
      maxPickupDaysAhead,
      ...computed,
    },
  };
}

export async function loadMtoEligiblePickupDatesByOfferingId(
  offeringBatchId: string,
  quantity: number,
  now: Date = new Date(),
  options?: MtoEligiblePickupDatesOptions,
): Promise<MtoEligiblePickupDatesResult> {
  const offering = await prisma.batch.findUnique({
    where: { id: offeringBatchId },
    include: offeringInclude,
  });

  if (!assertMtoOffering(offering)) {
    return { kind: "not_found" };
  }

  return computeForOffering(offering, quantity, now, options);
}

export async function loadMtoEligiblePickupDatesByProduct(
  productId: string,
  pickupLocationId: string,
  quantity: number,
  now: Date = new Date(),
  options?: MtoEligiblePickupDatesOptions,
): Promise<MtoEligiblePickupDatesResult> {
  const offering = await prisma.batch.findFirst({
    where: {
      productId,
      pickupLocationId,
      mode: "made_to_order",
      sourceOfferingBatchId: null,
      archivedAt: null,
      status: "open",
    },
    orderBy: { openAt: "desc" },
    include: offeringInclude,
  });

  if (!assertMtoOffering(offering)) {
    return { kind: "not_found" };
  }

  return computeForOffering(offering, quantity, now, options);
}

export async function loadMtoOfferingDynamicCapacity(
  offeringBatchId: string,
  now: Date = new Date(),
): Promise<MtoDynamicSchedulableCapacity | null> {
  const offering = await prisma.batch.findUnique({
    where: { id: offeringBatchId },
    include: offeringInclude,
  });
  if (!assertMtoOffering(offering)) {
    return null;
  }

  const pickupHours = parsePickupHoursJson(offering.pickupLocation.pickupHours);
  if (!pickupHours?.length) {
    return null;
  }

  const systemConfig = await prisma.systemConfig.findUnique({
    where: { id: 1 },
    select: { mtoMaxPickupDaysAhead: true },
  });
  const systemHorizon = systemConfig?.mtoMaxPickupDaysAhead ?? 60;
  const maxPickupDaysAhead = resolveMaxPickupDaysAhead(
    offering.maxPickupDaysAhead,
    systemHorizon,
  );
  const leadTimeDays = offering.leadTimeDays;
  if (leadTimeDays == null) {
    return null;
  }

  const timeZone = timezoneForUsState(offering.pickupLocation.state);
  const earliestDate = computeMtoEarliestPickupDate(now, leadTimeDays, timeZone);
  const horizonEndDate = addCalendarDaysYmd(earliestDate, maxPickupDaysAhead);

  const groupPool = await findMtoGroupDayCapPool(offering.creationEventId);
  const maxUnitsPerPickupDay =
    groupPool?.maxUnitsPerPickupDay ?? offering.maxUnitsPerPickupDay;

  const committedUnitsByDate = await loadCommittedUnits(
    offering,
    earliestDate,
    horizonEndDate,
    offering.pickupLocation.state,
  );

  return computeMtoDynamicSchedulableCapacity({
    now,
    leadTimeDays,
    maxPickupDaysAhead,
    maxUnitsPerPickupDay,
    pickupHours,
    usState: offering.pickupLocation.state,
    listingOpenAt: offering.openAt,
    listingCloseAt: offering.closeAt,
    committedUnitsByDate,
  });
}
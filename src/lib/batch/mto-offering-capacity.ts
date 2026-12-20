import type { Batch, PickupLocation, Product } from "@prisma/client";

import { prisma } from "@/lib/db";
import { parsePickupHoursJson } from "@/lib/pickup-location/validation";

import {
  computeMtoAutoListingCapacity,
  deriveMtoOfferingCapacityView,
  resolveMaxPickupDaysAheadForOffering,
  usesMtoAutoListingCapacity,
  type MtoOfferingCapacityView,
} from "./mto-dynamic-listing-capacity";
import { mergeCommittedUnitsByDate } from "./mto-day-cap";
import {
  computeMtoEarliestPickupDate,
  computeMtoEligiblePickupDates,
} from "./mto-eligible-pickup-dates";
import { addCalendarDaysYmd } from "./multi-batch-dates";
import { timezoneForUsState } from "./state-timezone";

type OfferingRow = Pick<
  Batch,
  | "id"
  | "leadTimeDays"
  | "maxUnitsPerPickupDay"
  | "maxPickupDaysAhead"
  | "productionQuantity"
  | "availableQuantity"
  | "closeAt"
> & {
  pickupLocation: Pick<PickupLocation, "pickupHours" | "state">;
  product?: Pick<Product, "status">;
};

async function loadCommittedUnitsForOffering(
  offering: Pick<Batch, "id">,
  earliestDate: string,
  horizonEndDate: string,
  usState: string,
): Promise<Map<string, number>> {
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

export async function resolveMtoOfferingCapacityView(
  offering: OfferingRow,
  input: {
    now: Date;
    acceptingOrders: boolean;
    orderingClosed: boolean;
    quantity?: number;
    systemMtoMaxPickupDaysAhead?: number;
  },
): Promise<MtoOfferingCapacityView | null> {
  if (offering.leadTimeDays == null) {
    return null;
  }

  const pickupHours = parsePickupHoursJson(offering.pickupLocation.pickupHours);
  if (!pickupHours?.length) {
    return null;
  }

  let systemHorizon = input.systemMtoMaxPickupDaysAhead;
  if (systemHorizon == null) {
    const systemConfig = await prisma.systemConfig.findUnique({
      where: { id: 1 },
      select: { mtoMaxPickupDaysAhead: true },
    });
    systemHorizon = systemConfig?.mtoMaxPickupDaysAhead ?? 60;
  }

  const maxPickupDaysAhead = resolveMaxPickupDaysAheadForOffering(
    offering.maxPickupDaysAhead,
    systemHorizon,
  );
  const leadTimeDays = offering.leadTimeDays;
  const timeZone = timezoneForUsState(offering.pickupLocation.state);
  const earliestDate = computeMtoEarliestPickupDate(
    input.now,
    leadTimeDays,
    timeZone,
  );
  const horizonEndDate = addCalendarDaysYmd(earliestDate, maxPickupDaysAhead);

  const committedUnitsByDate = await loadCommittedUnitsForOffering(
    offering,
    earliestDate,
    horizonEndDate,
    offering.pickupLocation.state,
  );

  const stockForEligibility = usesMtoAutoListingCapacity(offering)
    ? null
    : offering.availableQuantity;

  const eligible = computeMtoEligiblePickupDates({
    now: input.now,
    leadTimeDays,
    maxPickupDaysAhead,
    maxUnitsPerPickupDay: offering.maxUnitsPerPickupDay,
    availableQuantity: stockForEligibility,
    pickupHours,
    usState: offering.pickupLocation.state,
    quantity: input.quantity ?? 1,
    committedUnitsByDate,
  });

  const autoListingCapacity =
    offering.maxUnitsPerPickupDay != null &&
    usesMtoAutoListingCapacity(offering)
      ? computeMtoAutoListingCapacity({
          now: input.now,
          leadTimeDays,
          maxPickupDaysAhead,
          maxUnitsPerPickupDay: offering.maxUnitsPerPickupDay,
          pickupHours,
          usState: offering.pickupLocation.state,
          committedUnitsByDate,
          listingCloseAt: offering.closeAt,
        })
      : null;

  return deriveMtoOfferingCapacityView({
    offering,
    autoListingCapacity,
    hasEligiblePickupForQuantity: eligible.eligibleDates.length > 0,
    acceptingOrders: input.acceptingOrders,
    orderingClosed: input.orderingClosed,
  });
}
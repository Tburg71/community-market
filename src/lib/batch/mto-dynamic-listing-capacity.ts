import type { PickupHoursWindow } from "@/lib/pickup-location/types";
import { localDateKeyInTimeZone } from "@/lib/sms/member-local-time";

import { addCalendarDaysYmd } from "./multi-batch-dates";
import { dayCapRemaining } from "./mto-day-cap";
import {
  computeMtoEarliestPickupDate,
  isPickupHoursDay,
  resolveMaxPickupDaysAhead,
} from "./mto-eligible-pickup-dates";
import { timezoneForUsState } from "./state-timezone";

export type MtoOfferingCapacityFields = {
  productionQuantity: number | null;
  maxUnitsPerPickupDay: number | null;
  availableQuantity: number | null;
};

/** Per-day throughput cap with no lifetime safety cap → derived listing capacity. */
export function usesMtoAutoListingCapacity(
  offering: MtoOfferingCapacityFields,
): boolean {
  return (
    offering.maxUnitsPerPickupDay != null && offering.productionQuantity == null
  );
}

/** Lifetime safety cap on the offering row; decremented on order create. */
export function shouldReserveMtoOfferingLifetimeStock(
  offering: MtoOfferingCapacityFields,
): boolean {
  return offering.productionQuantity != null;
}

export function resolveMtoOfferingStockForEligibility(
  offering: MtoOfferingCapacityFields,
): number | null {
  if (usesMtoAutoListingCapacity(offering)) {
    return null;
  }
  return offering.availableQuantity;
}

export type MtoAutoListingCapacityInput = {
  now: Date;
  leadTimeDays: number;
  maxPickupDaysAhead: number;
  maxUnitsPerPickupDay: number;
  pickupHours: PickupHoursWindow[];
  usState: string;
  committedUnitsByDate: ReadonlyMap<string, number>;
  listingCloseAt: Date;
};

/**
 * Sum of remaining per-day units over eligible future pickup calendar days
 * from earliest pickup through min(horizon, listing close local date).
 */
export function computeMtoAutoListingCapacity(
  input: MtoAutoListingCapacityInput,
): number {
  const timeZone = timezoneForUsState(input.usState);
  const earliestDate = computeMtoEarliestPickupDate(
    input.now,
    input.leadTimeDays,
    timeZone,
  );
  const horizonEndDate = addCalendarDaysYmd(
    earliestDate,
    input.maxPickupDaysAhead,
  );
  const listingCloseLocal = localDateKeyInTimeZone(
    timeZone,
    input.listingCloseAt,
  );
  const scanEndDate =
    listingCloseLocal < horizonEndDate ? listingCloseLocal : horizonEndDate;

  let total = 0;
  let cursor = earliestDate;
  while (cursor <= scanEndDate) {
    if (isPickupHoursDay(cursor, input.pickupHours, timeZone)) {
      const committed = input.committedUnitsByDate.get(cursor) ?? 0;
      total +=
        dayCapRemaining(input.maxUnitsPerPickupDay, committed) ?? 0;
    }
    cursor = addCalendarDaysYmd(cursor, 1);
  }
  return total;
}

export type MtoOfferingCapacityView = {
  availableQuantity: number | null;
  soldOut: boolean;
  usesAutoListingCapacity: boolean;
};

export function deriveMtoOfferingCapacityView(input: {
  offering: MtoOfferingCapacityFields;
  autoListingCapacity: number | null;
  hasEligiblePickupForQuantity: boolean;
  acceptingOrders: boolean;
  orderingClosed: boolean;
}): MtoOfferingCapacityView {
  const usesAuto = usesMtoAutoListingCapacity(input.offering);
  const accepting =
    input.acceptingOrders && !input.orderingClosed;

  let availableQuantity: number | null;
  if (usesAuto && input.autoListingCapacity != null) {
    availableQuantity = input.autoListingCapacity;
  } else if (input.offering.productionQuantity != null) {
    availableQuantity = input.offering.availableQuantity;
  } else {
    availableQuantity = null;
  }

  const soldOut =
    accepting &&
    (usesAuto
      ? !input.hasEligiblePickupForQuantity
      : input.offering.availableQuantity != null &&
        input.offering.availableQuantity <= 0);

  return {
    availableQuantity,
    soldOut,
    usesAutoListingCapacity: usesAuto,
  };
}

export function resolveMaxPickupDaysAheadForOffering(
  offeringMaxPickupDaysAhead: number | null,
  systemMtoMaxPickupDaysAhead: number,
): number {
  return resolveMaxPickupDaysAhead(
    offeringMaxPickupDaysAhead,
    systemMtoMaxPickupDaysAhead,
  );
}
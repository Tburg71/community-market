import type { PickupHoursWindow } from "@/lib/pickup-location/types";
import { localDateKeyInTimeZone } from "@/lib/sms/member-local-time";

import {
  computeMtoEarliestPickupDate,
  isPickupHoursDay,
  resolveMaxPickupDaysAhead,
} from "./mto-eligible-pickup-dates";
import { dayCapRemaining } from "./mto-day-cap";
import { addCalendarDaysYmd } from "./multi-batch-dates";
import { timezoneForUsState } from "./state-timezone";

export type MtoDynamicCapacityInput = {
  now: Date;
  leadTimeDays: number;
  maxPickupDaysAhead: number;
  maxUnitsPerPickupDay: number | null;
  pickupHours: PickupHoursWindow[];
  usState: string;
  listingOpenAt: Date;
  listingCloseAt: Date;
  committedUnitsByDate: ReadonlyMap<string, number>;
};

function maxYmd(a: string, b: string): string {
  return a >= b ? a : b;
}

function minYmd(a: string, b: string): string {
  return a <= b ? a : b;
}

/** Inclusive pickup dates contributing to schedulable capacity (listing window ∩ horizon ∩ lead time). */
export function resolveMtoCapacityDateBounds(input: {
  now: Date;
  leadTimeDays: number;
  maxPickupDaysAhead: number;
  usState: string;
  listingOpenAt: Date;
  listingCloseAt: Date;
}): { startDate: string; endDate: string } {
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
  const listingOpenLocal = localDateKeyInTimeZone(
    timeZone,
    input.listingOpenAt,
  );
  const listingCloseLocal = localDateKeyInTimeZone(
    timeZone,
    input.listingCloseAt,
  );
  return {
    startDate: maxYmd(earliestDate, listingOpenLocal),
    endDate: minYmd(horizonEndDate, listingCloseLocal),
  };
}

export type MtoDynamicSchedulableCapacity = {
  /** Sum of per-day headroom; null when no per-day cap (unlimited at offering level). */
  totalRemaining: number | null;
  /** Largest single-day remaining headroom (for checkout max quantity). */
  maxSingleDayRemaining: number | null;
  hasCapacityForQuantity: (quantity: number) => boolean;
};

export function computeMtoDynamicSchedulableCapacity(
  input: MtoDynamicCapacityInput,
): MtoDynamicSchedulableCapacity {
  const timeZone = timezoneForUsState(input.usState);
  const { startDate, endDate } = resolveMtoCapacityDateBounds({
    now: input.now,
    leadTimeDays: input.leadTimeDays,
    maxPickupDaysAhead: input.maxPickupDaysAhead,
    usState: input.usState,
    listingOpenAt: input.listingOpenAt,
    listingCloseAt: input.listingCloseAt,
  });

  let totalRemaining = 0;
  let maxSingleDayRemaining = 0;
  let anyPickupDayInRange = false;

  if (startDate <= endDate) {
    let cursor = startDate;
    while (cursor <= endDate) {
      if (isPickupHoursDay(cursor, input.pickupHours, timeZone)) {
        anyPickupDayInRange = true;
        const committed = input.committedUnitsByDate.get(cursor) ?? 0;
        const dayRemaining = dayCapRemaining(
          input.maxUnitsPerPickupDay,
          committed,
        );
        if (dayRemaining != null && dayRemaining >= 1) {
          totalRemaining += dayRemaining;
          if (dayRemaining > maxSingleDayRemaining) {
            maxSingleDayRemaining = dayRemaining;
          }
        } else if (input.maxUnitsPerPickupDay == null) {
          // unlimited per-day throughput
        }
      }
      cursor = addCalendarDaysYmd(cursor, 1);
    }
  }

  const unlimited = input.maxUnitsPerPickupDay == null;
  const hasCapacityForQuantity = (quantity: number) => {
    if (!Number.isInteger(quantity) || quantity < 1) return false;
    if (!anyPickupDayInRange) return false;
    if (unlimited) return true;
    if (startDate > endDate) return false;
    let cursor = startDate;
    while (cursor <= endDate) {
      if (isPickupHoursDay(cursor, input.pickupHours, timeZone)) {
        const committed = input.committedUnitsByDate.get(cursor) ?? 0;
        const dayRemaining = dayCapRemaining(
          input.maxUnitsPerPickupDay,
          committed,
        );
        if (dayRemaining != null && dayRemaining >= quantity) {
          return true;
        }
      }
      cursor = addCalendarDaysYmd(cursor, 1);
    }
    return false;
  };

  return {
    totalRemaining: unlimited ? null : totalRemaining,
    maxSingleDayRemaining: unlimited ? null : maxSingleDayRemaining,
    hasCapacityForQuantity,
  };
}

/** Total schedulable units at listing creation (open→close window, no orders yet). */
export function computeMtoListingWindowTotalCapacity(input: {
  usState: string;
  listingOpenAt: Date;
  listingCloseAt: Date;
  maxUnitsPerPickupDay: number | null;
  pickupHours: PickupHoursWindow[];
  leadTimeDays: number;
  maxPickupDaysAhead: number | null;
  systemMtoMaxPickupDaysAhead: number;
}): number | null {
  if (input.maxUnitsPerPickupDay == null) {
    return null;
  }
  const maxPickupDaysAhead = resolveMaxPickupDaysAhead(
    input.maxPickupDaysAhead,
    input.systemMtoMaxPickupDaysAhead,
  );
  const capacity = computeMtoDynamicSchedulableCapacity({
    now: input.listingOpenAt,
    leadTimeDays: input.leadTimeDays,
    maxPickupDaysAhead,
    maxUnitsPerPickupDay: input.maxUnitsPerPickupDay,
    pickupHours: input.pickupHours,
    usState: input.usState,
    listingOpenAt: input.listingOpenAt,
    listingCloseAt: input.listingCloseAt,
    committedUnitsByDate: new Map(),
  });
  return capacity.totalRemaining;
}
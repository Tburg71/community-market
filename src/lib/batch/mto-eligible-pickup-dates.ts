import type { PickupHoursWindow } from "@/lib/pickup-location/types";
import { localDateKeyInTimeZone } from "@/lib/sms/member-local-time";

import {
  addCalendarDaysYmd,
  countCalendarDaysInclusive,
} from "./multi-batch-dates";
import { dayCapRemaining } from "./mto-day-cap";
import { dayOfWeekForDate, zonedDateTimeToUtc } from "./batch-schedule";
import { timezoneForUsState } from "./state-timezone";

export type MtoEligiblePickupDatesInput = {
  now: Date;
  leadTimeDays: number;
  maxPickupDaysAhead: number;
  maxUnitsPerPickupDay: number | null;
  availableQuantity: number | null;
  pickupHours: PickupHoursWindow[];
  usState: string;
  quantity: number;
  committedUnitsByDate: ReadonlyMap<string, number>;
};

export type MtoEligiblePickupDateEntry = {
  date: string;
  remainingUnits: number | null;
};

export type MtoEligiblePickupDatesComputed = {
  earliestDate: string;
  horizonEndDate: string;
  defaultDate: string | null;
  eligibleDates: MtoEligiblePickupDateEntry[];
  disabledReasons: Record<string, string>;
};

export const MTO_DISABLED_BEFORE_EARLIEST = "before_earliest";
export const MTO_DISABLED_NOT_PICKUP_DAY = "not_pickup_day";
export const MTO_DISABLED_DAY_CAP_FULL = "day_cap_full";
export const MTO_DISABLED_BEYOND_HORIZON = "beyond_horizon";
export const MTO_DISABLED_OFFERING_STOCK = "offering_stock_insufficient";
export const MTO_DISABLED_POOL_SOLD_OUT = "pool_sold_out";

export function resolveMaxPickupDaysAhead(
  offeringMaxPickupDaysAhead: number | null,
  systemMtoMaxPickupDaysAhead: number,
): number {
  return offeringMaxPickupDaysAhead ?? systemMtoMaxPickupDaysAhead;
}

export function computeMtoEarliestPickupDate(
  now: Date,
  leadTimeDays: number,
  timeZone: string,
): string {
  const today = localDateKeyInTimeZone(timeZone, now);
  return addCalendarDaysYmd(today, leadTimeDays);
}

function parseYmd(dateStr: string): { year: number; month: number; day: number } {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateStr);
  if (!match) {
    throw new Error("Invalid date");
  }
  return {
    year: Number(match[1]),
    month: Number(match[2]),
    day: Number(match[3]),
  };
}

export function isPickupHoursDay(
  dateStr: string,
  pickupHours: PickupHoursWindow[],
  timeZone: string,
): boolean {
  if (pickupHours.length === 0) return false;
  const { year, month, day } = parseYmd(dateStr);
  const dow = dayOfWeekForDate(year, month, day, timeZone);
  return pickupHours.some((w) => w.day_of_week === dow);
}

export type DateEligibility = {
  eligible: boolean;
  reason?: string;
  remainingUnits: number | null;
};

export function evaluateMtoPickupDate(
  dateStr: string,
  input: Omit<
    MtoEligiblePickupDatesInput,
    "committedUnitsByDate"
  > & {
    earliestDate: string;
    horizonEndDate: string;
    committedUnits: number;
  },
): DateEligibility {
  const timeZone = timezoneForUsState(input.usState);
  const remainingUnits = dayCapRemaining(
    input.maxUnitsPerPickupDay,
    input.committedUnits,
  );

  if (dateStr < input.earliestDate) {
    return { eligible: false, reason: MTO_DISABLED_BEFORE_EARLIEST, remainingUnits };
  }
  if (dateStr > input.horizonEndDate) {
    return { eligible: false, reason: MTO_DISABLED_BEYOND_HORIZON, remainingUnits };
  }
  if (!isPickupHoursDay(dateStr, input.pickupHours, timeZone)) {
    return { eligible: false, reason: MTO_DISABLED_NOT_PICKUP_DAY, remainingUnits };
  }
  if (
    remainingUnits != null &&
    remainingUnits < input.quantity
  ) {
    return { eligible: false, reason: MTO_DISABLED_DAY_CAP_FULL, remainingUnits };
  }

  return { eligible: true, remainingUnits };
}

export function computeMtoEligiblePickupDates(
  input: MtoEligiblePickupDatesInput,
): MtoEligiblePickupDatesComputed {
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

  const eligibleDates: MtoEligiblePickupDateEntry[] = [];
  const disabledReasons: Record<string, string> = {};
  let defaultDate: string | null = null;

  let cursor = earliestDate;
  while (cursor <= horizonEndDate) {
    const committedUnits = input.committedUnitsByDate.get(cursor) ?? 0;
    const verdict = evaluateMtoPickupDate(cursor, {
      ...input,
      earliestDate,
      horizonEndDate,
      committedUnits,
    });

    if (!verdict.eligible && verdict.reason) {
      disabledReasons[cursor] = verdict.reason;
    }
    if (verdict.eligible) {
      eligibleDates.push({
        date: cursor,
        remainingUnits: verdict.remainingUnits,
      });
      if (defaultDate == null) {
        defaultDate = cursor;
      }
    }
    cursor = addCalendarDaysYmd(cursor, 1);
  }

  return {
    earliestDate,
    horizonEndDate,
    defaultDate,
    eligibleDates,
    disabledReasons,
  };
}

/** DST regression helper: earliest date after lead time uses calendar days in producer TZ. */
export function mtoLeadTimeCalendarDaysSmoke(
  now: Date,
  leadTimeDays: number,
  usState: string,
): { today: string; earliest: string; daySpan: number } {
  const timeZone = timezoneForUsState(usState);
  const today = localDateKeyInTimeZone(timeZone, now);
  const earliest = computeMtoEarliestPickupDate(now, leadTimeDays, timeZone);
  return {
    today,
    earliest,
    daySpan: countCalendarDaysInclusive(today, earliest) - 1,
  };
}

/** Local pickup date for a materialized slice window start (tests / tooling). */
export function pickupLocalDateFromWindowStart(
  start: Date,
  usState: string,
): string {
  const timeZone = timezoneForUsState(usState);
  return localDateKeyInTimeZone(timeZone, start);
}

export function noonUtcForLocalDate(dateStr: string, usState: string): Date {
  const timeZone = timezoneForUsState(usState);
  const { year, month, day } = parseYmd(dateStr);
  return zonedDateTimeToUtc(year, month, day, 12, 0, timeZone);
}

/** After eligible dates reload (e.g. quantity change), keep the user's date when still valid. */
export function resolveMtoPickupDateAfterEligibleReload(params: {
  eligibleDates: MtoEligiblePickupDateEntry[];
  defaultDate: string | null;
  previousSelection: string | null;
}): { date: string | null; bumpedFromPrevious: boolean } {
  const { eligibleDates, defaultDate, previousSelection } = params;
  const eligibleDateKeys = new Set(eligibleDates.map((e) => e.date));

  const initialDefault =
    defaultDate && eligibleDateKeys.has(defaultDate)
      ? defaultDate
      : (eligibleDates[0]?.date ?? null);

  if (!previousSelection) {
    return { date: initialDefault, bumpedFromPrevious: false };
  }

  if (eligibleDateKeys.has(previousSelection)) {
    return { date: previousSelection, bumpedFromPrevious: false };
  }

  const nextAfterPrevious = eligibleDates.find(
    (e) => e.date > previousSelection,
  );
  const bumpedTo = nextAfterPrevious?.date ?? eligibleDates[0]?.date ?? null;
  return {
    date: bumpedTo,
    bumpedFromPrevious: bumpedTo != null && bumpedTo !== previousSelection,
  };
}
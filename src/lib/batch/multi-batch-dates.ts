import type { PickupDayOfWeek } from "@/lib/pickup-location/types";

import { dayOfWeekForDate, zonedDateTimeToUtc } from "./batch-schedule";
import { timezoneForUsState } from "./state-timezone";

export const MULTI_BATCH_FREQUENCIES = [
  "daily",
  "weekdays",
  "specific_days",
] as const;

export type MultiBatchFrequency = (typeof MULTI_BATCH_FREQUENCIES)[number];

const WEEKDAYS: PickupDayOfWeek[] = [
  "monday",
  "tuesday",
  "wednesday",
  "thursday",
  "friday",
];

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

/** Add calendar days in YYYY-MM-DD (timezone-neutral calendar math). */
export function addCalendarDaysYmd(dateStr: string, days: number): string {
  const { year, month, day } = parseYmd(dateStr);
  const utc = new Date(Date.UTC(year, month - 1, day + days));
  const y = utc.getUTCFullYear();
  const m = String(utc.getUTCMonth() + 1).padStart(2, "0");
  const d = String(utc.getUTCDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function countCalendarDaysInclusive(fromDate: string, toDate: string): number {
  let count = 0;
  let cursor = fromDate;
  while (cursor <= toDate) {
    count += 1;
    cursor = addCalendarDaysYmd(cursor, 1);
  }
  return count;
}

export type ExpandMultiBatchDatesInput = {
  fromDate: string;
  toDate: string;
  frequency: MultiBatchFrequency;
  specificDays?: PickupDayOfWeek[];
  usState: string;
};

export function expandMultiBatchPickupDates(
  input: ExpandMultiBatchDatesInput,
): string[] {
  const { fromDate, toDate, frequency, specificDays, usState } = input;
  const timeZone = timezoneForUsState(usState);
  const dates: string[] = [];
  let cursor = fromDate;

  while (cursor <= toDate) {
    const { year, month, day } = parseYmd(cursor);
    const dow = dayOfWeekForDate(year, month, day, timeZone);

    let include = false;
    if (frequency === "daily") {
      include = true;
    } else if (frequency === "weekdays") {
      include = WEEKDAYS.includes(dow);
    } else {
      include = (specificDays ?? []).includes(dow);
    }

    if (include) {
      dates.push(cursor);
    }
    cursor = addCalendarDaysYmd(cursor, 1);
  }

  return dates;
}

/** Stable label for a pickup date in producer timezone. */
export function formatPickupDateLabel(
  pickupDate: string,
  usState: string,
): string {
  const timeZone = timezoneForUsState(usState);
  const { year, month, day } = parseYmd(pickupDate);
  const instant = zonedDateTimeToUtc(year, month, day, 12, 0, timeZone);
  return new Intl.DateTimeFormat("en-US", {
    timeZone,
    weekday: "short",
    month: "short",
    day: "numeric",
  }).format(instant);
}
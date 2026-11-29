import {
  PICKUP_DAYS_OF_WEEK,
  type PickupDayOfWeek,
  type PickupHoursWindow,
} from "@/lib/pickup-location/types";

export const QUICK_APPLY_WEEKDAYS: readonly PickupDayOfWeek[] = [
  "monday",
  "tuesday",
  "wednesday",
  "thursday",
  "friday",
];

export const QUICK_APPLY_WEEKEND: readonly PickupDayOfWeek[] = [
  "saturday",
  "sunday",
];

export const QUICK_APPLY_EVERY_DAY = PICKUP_DAYS_OF_WEEK;

/**
 * Upserts pickup windows for the given days with the same start/end times.
 * Existing windows for those days are replaced; other days are unchanged.
 * Result is ordered Mon–Sun with at most one window per day.
 */
export function mergeQuickApplyHours(
  existing: PickupHoursWindow[],
  days: readonly PickupDayOfWeek[],
  startTime: string,
  endTime: string,
): PickupHoursWindow[] {
  const byDay = new Map<PickupDayOfWeek, PickupHoursWindow>();
  for (const row of existing) {
    byDay.set(row.day_of_week, row);
  }
  const uniqueDays = new Set(days);
  for (const day of uniqueDays) {
    byDay.set(day, {
      day_of_week: day,
      start_time: startTime,
      end_time: endTime,
    });
  }
  return PICKUP_DAYS_OF_WEEK.filter((d) => byDay.has(d)).map(
    (d) => byDay.get(d)!,
  );
}
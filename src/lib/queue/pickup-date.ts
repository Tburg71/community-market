import { timezoneForUsState } from "@/lib/batch/state-timezone";
import { pickupWindowStart } from "@/lib/member/browse-catalog";

/** Calendar date `YYYY-MM-DD` for a batch pickup instant in producer local time. */
export function pickupCalendarDateFromInstant(
  instant: Date,
  usState: string,
): string {
  const timeZone = timezoneForUsState(usState);
  return new Intl.DateTimeFormat("en-CA", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(instant);
}

export function pickupCalendarDateFromBatchWindow(
  effectivePickupWindow: unknown,
  usState: string,
): string | null {
  const start = pickupWindowStart(effectivePickupWindow);
  if (!start) return null;
  return pickupCalendarDateFromInstant(start, usState);
}

export function parseTargetDateYmd(value: string): Date {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!match) {
    throw new Error("Invalid target date");
  }
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  return new Date(Date.UTC(year, month - 1, day));
}

export function targetDatesEqual(
  a: Date | null,
  bYmd: string | null,
): boolean {
  if (!a || !bYmd) return false;
  const key = a.toISOString().slice(0, 10);
  return key === bYmd;
}
/** Wall-clock hour (0–23) for an instant in an IANA timezone. */
export function localHourInTimeZone(timeZone: string, instant: Date): number {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone,
    hour: "numeric",
    hourCycle: "h23",
  }).formatToParts(instant);
  const hourPart = parts.find((p) => p.type === "hour");
  return hourPart ? Number(hourPart.value) : 0;
}

/** Calendar YYYY-MM-DD for an instant in an IANA timezone. */
export function localDateKeyInTimeZone(timeZone: string, instant: Date): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(instant);
}

/** UTC range covering one local calendar day in the given timezone. */
export function localDayUtcRange(
  timeZone: string,
  dateKey: string,
): { start: Date; end: Date } {
  const start = zonedDateTimeToUtc(timeZone, dateKey, 0, 0, 0);
  const end = zonedDateTimeToUtc(timeZone, dateKey, 23, 59, 59);
  end.setMilliseconds(999);
  return { start, end };
}

/** Next local quiet-hours end (e.g. 8am) at or after `instant` when currently in quiet hours. */
export function nextQuietHoursEndInstant(input: {
  timeZone: string;
  quietEndHour: number;
  instant: Date;
}): Date {
  const dateKey = localDateKeyInTimeZone(input.timeZone, input.instant);
  const candidate = zonedDateTimeToUtc(
    input.timeZone,
    dateKey,
    input.quietEndHour,
    0,
    0,
  );
  if (candidate <= input.instant) {
    const [y, m, d] = dateKey.split("-").map(Number);
    const nextDay = new Date(Date.UTC(y, m - 1, d + 1));
    const nextKey = nextDay.toISOString().slice(0, 10);
    return zonedDateTimeToUtc(
      input.timeZone,
      nextKey,
      input.quietEndHour,
      0,
      0,
    );
  }
  return candidate;
}

/** True when local time is in quiet window (default 21:00–08:00). */
export function isWithinQuietHours(input: {
  timeZone: string;
  quietStartHour: number;
  quietEndHour: number;
  instant: Date;
}): boolean {
  const hour = localHourInTimeZone(input.timeZone, input.instant);
  const { quietStartHour, quietEndHour } = input;
  if (quietStartHour > quietEndHour) {
    return hour >= quietStartHour || hour < quietEndHour;
  }
  return hour >= quietStartHour && hour < quietEndHour;
}

/**
 * Converts a local wall time on a calendar day in `timeZone` to a UTC Date.
 * Uses iterative offset lookup for DST edges.
 */
function zonedDateTimeToUtc(
  timeZone: string,
  dateKey: string,
  hour: number,
  minute: number,
  second: number,
): Date {
  const [year, month, day] = dateKey.split("-").map(Number);
  const guess = new Date(Date.UTC(year, month - 1, day, hour, minute, second));
  const formatter = new Intl.DateTimeFormat("en-US", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hourCycle: "h23",
  });

  for (let i = 0; i < 3; i += 1) {
    const parts = formatter.formatToParts(guess);
    const read = (type: string) =>
      Number(parts.find((p) => p.type === type)?.value ?? "0");
    const localAsUtc = Date.UTC(
      read("year"),
      read("month") - 1,
      read("day"),
      read("hour"),
      read("minute"),
      read("second"),
    );
    const target = Date.UTC(year, month - 1, day, hour, minute, second);
    const diffMs = target - localAsUtc;
    if (diffMs === 0) break;
    guess.setTime(guess.getTime() + diffMs);
  }
  return guess;
}
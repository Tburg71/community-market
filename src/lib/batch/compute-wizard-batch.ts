import type { BatchStatus } from "@prisma/client";

import type { PickupDayOfWeek, PickupHoursWindow } from "@/lib/pickup-location/types";

import { timezoneForUsState } from "./state-timezone";

export type CloseTimePattern = "24h_before" | "12h_before";

export type WizardBatchScheduleInput = {
  pickupDate: string;
  pickupHours: PickupHoursWindow[];
  usState: string;
  closePattern: CloseTimePattern;
  now: Date;
};

export type WizardBatchSchedule = {
  openAt: Date;
  closeAt: Date;
  readyAt: Date;
  effectivePickupWindow: {
    start_ts: string;
    end_ts: string;
    day_of_week: PickupDayOfWeek;
  };
  status: BatchStatus;
};

function parsePickupDate(dateStr: string): { year: number; month: number; day: number } {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateStr);
  if (!match) {
    throw new Error("Invalid pickup date");
  }
  return {
    year: Number(match[1]),
    month: Number(match[2]),
    day: Number(match[3]),
  };
}

/** Wall-clock date/time in `timeZone` as UTC instant (no DST surprises in tests when mocked). */
export function zonedDateTimeToUtc(
  year: number,
  month: number,
  day: number,
  hour: number,
  minute: number,
  timeZone: string,
): Date {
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

  const guess = new Date(Date.UTC(year, month - 1, day, hour, minute, 0));

  for (let attempt = 0; attempt < 3; attempt++) {
    const parts = formatter.formatToParts(guess);
    const part = (type: string) =>
      Number(parts.find((p) => p.type === type)?.value ?? "0");
    const fy = part("year");
    const fm = part("month");
    const fd = part("day");
    const fh = part("hour");
    const fmin = part("minute");

    const diffMinutes =
      (year - fy) * 525600 +
      (month - fm) * 43200 +
      (day - fd) * 1440 +
      (hour - fh) * 60 +
      (minute - fmin);

    if (diffMinutes === 0) {
      return guess;
    }
    guess.setUTCMinutes(guess.getUTCMinutes() + diffMinutes);
  }

  return guess;
}

function dayOfWeekForDate(
  year: number,
  month: number,
  day: number,
  timeZone: string,
): PickupDayOfWeek {
  const utcNoon = zonedDateTimeToUtc(year, month, day, 12, 0, timeZone);
  const formatter = new Intl.DateTimeFormat("en-US", {
    timeZone,
    weekday: "long",
  });
  const long = formatter.format(utcNoon).toLowerCase();
  return long as PickupDayOfWeek;
}

function pickHoursWindow(
  windows: PickupHoursWindow[],
  day: PickupDayOfWeek,
): PickupHoursWindow {
  const exact = windows.find((w) => w.day_of_week === day);
  if (exact) return exact;
  return windows[0];
}

function parseHourMinute(time: string): { hour: number; minute: number } {
  const [h, m] = time.split(":").map(Number);
  return { hour: h, minute: m };
}

export function computeWizardBatchSchedule(
  input: WizardBatchScheduleInput,
): WizardBatchSchedule {
  const { pickupDate, pickupHours, usState, closePattern, now } = input;
  if (pickupHours.length === 0) {
    throw new Error("Pickup location has no hours");
  }

  const timeZone = timezoneForUsState(usState);
  const { year, month, day } = parsePickupDate(pickupDate);
  const dow = dayOfWeekForDate(year, month, day, timeZone);
  const window = pickHoursWindow(pickupHours, dow);

  const startParts = parseHourMinute(window.start_time);
  const endParts = parseHourMinute(window.end_time);

  const pickupStart = zonedDateTimeToUtc(
    year,
    month,
    day,
    startParts.hour,
    startParts.minute,
    timeZone,
  );
  const pickupEnd = zonedDateTimeToUtc(
    year,
    month,
    day,
    endParts.hour,
    endParts.minute,
    timeZone,
  );

  const readyAt = pickupStart;

  const hoursBefore = closePattern === "12h_before" ? 12 : 24;
  const closeAt = new Date(
    pickupStart.getTime() - hoursBefore * 60 * 60 * 1000,
  );

  const openAt = new Date(now.getTime() + 60 * 1000);

  if (!(closeAt > openAt && closeAt > now)) {
    throw new Error("Close time must be after now; choose a later pickup date.");
  }
  if (!(readyAt > closeAt)) {
    throw new Error("Pickup window must start after the batch closes.");
  }
  if (!(pickupStart > now)) {
    throw new Error("Pickup date must be in the future.");
  }

  const status = resolveBatchStatusAtCreation(openAt, now);

  return {
    openAt,
    closeAt,
    readyAt,
    effectivePickupWindow: {
      start_ts: pickupStart.toISOString(),
      end_ts: pickupEnd.toISOString(),
      day_of_week: window.day_of_week,
    },
    status,
  };
}

export function resolveBatchStatusAtCreation(
  openAt: Date,
  now: Date,
): BatchStatus {
  return openAt <= now ? "open" : "scheduled";
}
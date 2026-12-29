import type { BatchStatus } from "@prisma/client";

import type { PickupDayOfWeek, PickupHoursWindow } from "@/lib/pickup-location/types";

import { timezoneForUsState } from "./state-timezone";
import type {
  EffectivePickupWindow,
  MtoListingClosePattern,
  PickupDerivedClosePattern,
  PickupWindowOverride,
} from "./types";
import {
  BATCH_CLOSE_IN_PAST_MESSAGE,
  BATCH_PICKUP_IN_PAST_MESSAGE,
} from "./types";

export type BatchScheduleInput = {
  pickupDate: string;
  pickupHours: PickupHoursWindow[];
  usState: string;
  closePattern: PickupDerivedClosePattern;
  explicitCloseAt?: Date | null;
  pickupWindowOverride?: PickupWindowOverride | null;
  openAt?: Date | null;
  now: Date;
};

export type BatchSchedule = {
  openAt: Date;
  closeAt: Date;
  readyAt: Date;
  effectivePickupWindow: EffectivePickupWindow;
  pickupWindowOverride: PickupWindowOverride | null;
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

/** Wall-clock date/time in `timeZone` as UTC instant. */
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

export function dayOfWeekForDate(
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

export function resolveBatchStatusAtCreation(
  openAt: Date,
  now: Date,
): BatchStatus {
  return openAt <= now ? "open" : "scheduled";
}

export function computeBatchSchedule(input: BatchScheduleInput): BatchSchedule {
  const {
    pickupDate,
    pickupHours,
    usState,
    closePattern,
    explicitCloseAt,
    pickupWindowOverride,
    openAt: openAtInput,
    now,
  } = input;

  if (pickupHours.length === 0) {
    throw new Error("Pickup location has no hours");
  }

  const timeZone = timezoneForUsState(usState);
  const { year, month, day } = parsePickupDate(pickupDate);
  const dow = dayOfWeekForDate(year, month, day, timeZone);
  const window = pickHoursWindow(pickupHours, dow);

  const startParts = parseHourMinute(window.start_time);
  const endParts = parseHourMinute(window.end_time);

  let pickupStart = zonedDateTimeToUtc(
    year,
    month,
    day,
    startParts.hour,
    startParts.minute,
    timeZone,
  );
  let pickupEnd = zonedDateTimeToUtc(
    year,
    month,
    day,
    endParts.hour,
    endParts.minute,
    timeZone,
  );

  let storedOverride: PickupWindowOverride | null = null;

  if (pickupWindowOverride?.type === "arrange_directly") {
    storedOverride = pickupWindowOverride;
  } else if (pickupWindowOverride?.type === "window") {
    const overrideStart = new Date(pickupWindowOverride.start_ts);
    const overrideEnd = new Date(pickupWindowOverride.end_ts);
    if (
      Number.isNaN(overrideStart.getTime()) ||
      Number.isNaN(overrideEnd.getTime())
    ) {
      throw new Error("Invalid pickup window override");
    }
    if (!(overrideEnd > overrideStart)) {
      throw new Error("Pickup window end must be after start");
    }
    pickupStart = overrideStart;
    pickupEnd = overrideEnd;
    storedOverride = pickupWindowOverride;
  }

  let closeAt: Date;
  if (closePattern === "explicit") {
    if (!explicitCloseAt || Number.isNaN(explicitCloseAt.getTime())) {
      throw new Error("Explicit close time is required");
    }
    closeAt = explicitCloseAt;
  } else {
    const hoursBefore = closePattern === "12h_before" ? 12 : 24;
    closeAt = new Date(pickupStart.getTime() - hoursBefore * 60 * 60 * 1000);
  }

  const openAt =
    openAtInput ?? new Date(Math.max(now.getTime() + 60 * 1000, now.getTime() + 1));

  const readyAt = new Date(pickupStart.getTime() - 1000);

  if (!(pickupStart > now)) {
    throw new Error(BATCH_PICKUP_IN_PAST_MESSAGE);
  }
  if (!(closeAt > now)) {
    throw new Error(BATCH_CLOSE_IN_PAST_MESSAGE);
  }
  if (!(closeAt > openAt)) {
    throw new Error("Close time must be after open time");
  }
  if (!(readyAt > closeAt)) {
    throw new Error("Ready time must be after close time");
  }
  if (!(pickupStart > readyAt)) {
    throw new Error("Pickup window must start after ready time");
  }

  const status = resolveBatchStatusAtCreation(openAt, now);

  const effectivePickupWindow: EffectivePickupWindow = {
    start_ts: pickupStart.toISOString(),
    end_ts: pickupEnd.toISOString(),
    day_of_week: window.day_of_week,
  };

  return {
    openAt,
    closeAt,
    readyAt,
    effectivePickupWindow,
    pickupWindowOverride: storedOverride,
    status,
  };
}

const MTO_LISTING_CLOSE_DAYS: Record<
  Exclude<MtoListingClosePattern, "explicit">,
  number
> = {
  "7d_after_open": 7,
  "30d_after_open": 30,
  "60d_after_open": 60,
  "90d_after_open": 90,
};

export type MtoOfferingListingScheduleInput = {
  usState: string;
  closePattern: MtoListingClosePattern;
  explicitCloseAt?: Date | null;
  openAt?: Date | null;
  now: Date;
};

export type MtoOfferingListingSchedule = {
  openAt: Date;
  closeAt: Date;
  readyAt: Date;
  effectivePickupWindow: null;
  pickupWindowOverride: null;
  status: BatchStatus;
};

function zonedInstantParts(instant: Date, timeZone: string) {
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
  const parts = formatter.formatToParts(instant);
  const part = (type: string) =>
    Number(parts.find((p) => p.type === type)?.value ?? "0");
  return {
    year: part("year"),
    month: part("month"),
    day: part("day"),
    hour: part("hour"),
    minute: part("minute"),
    second: part("second"),
  };
}

function addCalendarDaysLocal(
  year: number,
  month: number,
  day: number,
  days: number,
): { year: number; month: number; day: number } {
  const utc = new Date(Date.UTC(year, month - 1, day + days));
  return {
    year: utc.getUTCFullYear(),
    month: utc.getUTCMonth() + 1,
    day: utc.getUTCDate(),
  };
}

/** Listing open/close for MTO offering rows (no pickup date at create). */
export function computeMtoOfferingListingSchedule(
  input: MtoOfferingListingScheduleInput,
): MtoOfferingListingSchedule {
  const { usState, closePattern, explicitCloseAt, openAt: openAtInput, now } =
    input;

  const timeZone = timezoneForUsState(usState);
  const openAt =
    openAtInput ?? new Date(Math.max(now.getTime() + 60 * 1000, now.getTime() + 1));

  if (!(openAt > now)) {
    throw new Error("Ordering must open in the future");
  }

  let closeAt: Date;
  if (closePattern === "explicit") {
    if (!explicitCloseAt || Number.isNaN(explicitCloseAt.getTime())) {
      throw new Error("Explicit close time is required");
    }
    closeAt = explicitCloseAt;
  } else {
    const days = MTO_LISTING_CLOSE_DAYS[closePattern];
    const openParts = zonedInstantParts(openAt, timeZone);
    const target = addCalendarDaysLocal(
      openParts.year,
      openParts.month,
      openParts.day,
      days,
    );
    closeAt = zonedDateTimeToUtc(
      target.year,
      target.month,
      target.day,
      openParts.hour,
      openParts.minute,
      timeZone,
    );
  }

  if (!(closeAt > now)) {
    throw new Error(BATCH_CLOSE_IN_PAST_MESSAGE);
  }
  if (!(closeAt > openAt)) {
    throw new Error("Close time must be after open time");
  }

  const readyAt = new Date(closeAt.getTime());
  const status = resolveBatchStatusAtCreation(openAt, now);

  return {
    openAt,
    closeAt,
    readyAt,
    effectivePickupWindow: null,
    pickupWindowOverride: null,
    status,
  };
}

export type BatchCreateClientValidationInput = {
  pickupDate: string;
  pickupHours: PickupHoursWindow[];
  usState: string;
  closePattern: PickupDerivedClosePattern;
  explicitCloseLocal?: string;
  openAtLocal?: string;
  pickupWindowOverride?: PickupWindowOverride | null;
};

/** Client-side validation for P9/P10 batch create forms. */
export function validateBatchCreateScheduleClient(
  input: BatchCreateClientValidationInput,
): Record<string, string> {
  const now = new Date();
  const errors: Record<string, string> = {};

  const openAtLocal = input.openAtLocal?.trim() ?? "";
  let openAt: Date | null = null;
  if (openAtLocal) {
    openAt = new Date(openAtLocal);
    if (Number.isNaN(openAt.getTime())) {
      errors.openAt = "Enter a valid date and time";
      return errors;
    }
    if (!(openAt > now)) {
      errors.openAt = "Ordering must open in the future";
      return errors;
    }
  }

  let explicitCloseAt: Date | null = null;
  if (input.closePattern === "explicit") {
    const closeLocal = input.explicitCloseLocal?.trim() ?? "";
    if (!closeLocal) {
      errors.closeAt = "Explicit close time is required";
      return errors;
    }
    explicitCloseAt = new Date(closeLocal);
    if (Number.isNaN(explicitCloseAt.getTime())) {
      errors.closeAt = "Enter a valid date and time";
      return errors;
    }
  }

  try {
    computeBatchSchedule({
      pickupDate: input.pickupDate,
      pickupHours: input.pickupHours,
      usState: input.usState,
      closePattern: input.closePattern,
      explicitCloseAt,
      pickupWindowOverride: input.pickupWindowOverride ?? null,
      openAt,
      now,
    });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Could not build batch schedule";
    if (
      openAt &&
      (message === "Close time must be after open time" ||
        message === BATCH_CLOSE_IN_PAST_MESSAGE)
    ) {
      errors.openAt = "Ordering must open before orders close";
    } else if (message === "Explicit close time is required") {
      errors.closeAt = "Explicit close time is required";
    } else if (message === BATCH_CLOSE_IN_PAST_MESSAGE) {
      errors.closeAt = "Close time must be in the future";
    } else if (message === BATCH_PICKUP_IN_PAST_MESSAGE) {
      errors.pickupDate = "Pickup date must be in the future";
    } else {
      errors.pickupDate = message;
    }
  }

  return errors;
}

export type MtoOfferingClientValidationInput = {
  usState: string;
  closePattern: MtoListingClosePattern;
  explicitCloseLocal?: string;
  openAtLocal?: string;
};

export function validateMtoOfferingListingClient(
  input: MtoOfferingClientValidationInput,
): Record<string, string> {
  const now = new Date();
  const errors: Record<string, string> = {};

  const openAtLocal = input.openAtLocal?.trim() ?? "";
  let openAt: Date | null = null;
  if (openAtLocal) {
    openAt = new Date(openAtLocal);
    if (Number.isNaN(openAt.getTime())) {
      errors.openAt = "Enter a valid date and time";
      return errors;
    }
    if (!(openAt > now)) {
      errors.openAt = "Ordering must open in the future";
      return errors;
    }
  }

  let explicitCloseAt: Date | null = null;
  if (input.closePattern === "explicit") {
    const closeLocal = input.explicitCloseLocal?.trim() ?? "";
    if (!closeLocal) {
      errors.closeAt = "Explicit close time is required";
      return errors;
    }
    explicitCloseAt = new Date(closeLocal);
    if (Number.isNaN(explicitCloseAt.getTime())) {
      errors.closeAt = "Enter a valid date and time";
      return errors;
    }
  }

  try {
    computeMtoOfferingListingSchedule({
      usState: input.usState,
      closePattern: input.closePattern,
      explicitCloseAt,
      openAt,
      now,
    });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Could not build listing schedule";
    if (
      openAt &&
      (message === "Close time must be after open time" ||
        message === BATCH_CLOSE_IN_PAST_MESSAGE)
    ) {
      errors.openAt = "Ordering must open before listing closes";
    } else if (message === "Explicit close time is required") {
      errors.closeAt = "Explicit close time is required";
    } else if (message === BATCH_CLOSE_IN_PAST_MESSAGE) {
      errors.closeAt = "Listing close must be in the future";
    } else if (message === "Close time must be after open time") {
      errors.closeAt = "Listing close must be after ordering opens";
    } else {
      errors.closeAt = message;
    }
  }

  return errors;
}
import type { PickupDayOfWeek, PickupHoursWindow } from "@/lib/pickup-location/types";

import { computeBatchSchedule, dayOfWeekForDate } from "./batch-schedule";
import {
  expandMultiBatchPickupDates,
  type MultiBatchFrequency,
} from "./multi-batch-dates";
import { timezoneForUsState } from "./state-timezone";
import type { PickupDerivedClosePattern } from "./types";
import {
  BATCH_CLOSE_IN_PAST_MESSAGE,
  BATCH_PICKUP_IN_PAST_MESSAGE,
} from "./types";

export const PICKUP_HOURS_MISMATCH_WARNING =
  "Pickup location hours may not match this day; using the nearest configured window.";

export const BATCH_CAP_SKIP_WARNING =
  "Batch limit reached for this product; skipped.";

export type MultiBatchPreviewRow = {
  pickupDate: string;
  dayOfWeek: PickupDayOfWeek;
  valid: boolean;
  warning: string | null;
  error: string | null;
  closeAt: string | null;
  openAt: string | null;
  pickupStart: string | null;
  pickupEnd: string | null;
};

export type MultiBatchPreviewRowKeyed = MultiBatchPreviewRow & {
  pickupLocationId?: string;
};

/** Stable React list key; include location when multiple previews share a pickup date. */
export function multiBatchPreviewRowReactKey(
  row: Pick<MultiBatchPreviewRowKeyed, "pickupDate" | "pickupLocationId">,
  index?: number,
): string {
  const base = row.pickupLocationId
    ? `${row.pickupDate}-${row.pickupLocationId}`
    : row.pickupDate;
  return index === undefined ? base : `${base}-${index}`;
}

export type MultiBatchPreviewInput = {
  pickupDates: string[];
  pickupHours: PickupHoursWindow[];
  usState: string;
  closePattern: PickupDerivedClosePattern;
  openAt?: Date | null;
  now: Date;
};

function parseYmd(dateStr: string): { year: number; month: number; day: number } {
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

function hoursMismatchWarning(
  pickupHours: PickupHoursWindow[],
  pickupDate: string,
  usState: string,
): string | null {
  const timeZone = timezoneForUsState(usState);
  const { year, month, day } = parseYmd(pickupDate);
  const dow = dayOfWeekForDate(year, month, day, timeZone);
  const exact = pickupHours.some((w) => w.day_of_week === dow);
  return exact ? null : PICKUP_HOURS_MISMATCH_WARNING;
}

export function previewMultiBatchRows(
  input: MultiBatchPreviewInput,
): MultiBatchPreviewRow[] {
  const { pickupDates, pickupHours, usState, closePattern, openAt, now } =
    input;

  return pickupDates.map((pickupDate) => {
    const timeZone = timezoneForUsState(usState);
    const { year, month, day } = parseYmd(pickupDate);
    const dayOfWeek = dayOfWeekForDate(year, month, day, timeZone);
    const mismatchWarning = hoursMismatchWarning(
      pickupHours,
      pickupDate,
      usState,
    );

    try {
      const schedule = computeBatchSchedule({
        pickupDate,
        pickupHours,
        usState,
        closePattern,
        openAt: openAt ?? null,
        now,
      });

      return {
        pickupDate,
        dayOfWeek,
        valid: true,
        warning: mismatchWarning,
        error: null,
        closeAt: schedule.closeAt.toISOString(),
        openAt: schedule.openAt.toISOString(),
        pickupStart: schedule.effectivePickupWindow.start_ts,
        pickupEnd: schedule.effectivePickupWindow.end_ts,
      };
    } catch (error) {
      const message =
        error instanceof Error ? error.message : "Invalid batch schedule";
      const isSkippable =
        message === BATCH_CLOSE_IN_PAST_MESSAGE ||
        message === BATCH_PICKUP_IN_PAST_MESSAGE;

      return {
        pickupDate,
        dayOfWeek,
        valid: false,
        warning: mismatchWarning,
        error: isSkippable ? message : message,
        closeAt: null,
        openAt: null,
        pickupStart: null,
        pickupEnd: null,
      };
    }
  });
}

export function summarizeMultiBatchPreview(rows: MultiBatchPreviewRow[]): {
  validCount: number;
  skippedCount: number;
} {
  let validCount = 0;
  let skippedCount = 0;
  for (const row of rows) {
    if (row.valid) validCount += 1;
    else skippedCount += 1;
  }
  return { validCount, skippedCount };
}

export type BuildMultiBatchPreviewInput = {
  fromDate: string;
  toDate: string;
  frequency: MultiBatchFrequency;
  specificDays?: PickupDayOfWeek[] | null;
  closePattern: PickupDerivedClosePattern;
  pickupHours: PickupHoursWindow[];
  usState: string;
  openAt?: Date | null;
  now?: Date;
};

export function buildMultiBatchPreview(input: BuildMultiBatchPreviewInput): {
  preview: MultiBatchPreviewRow[];
  validCount: number;
  skippedCount: number;
} {
  const pickupDates = expandMultiBatchPickupDates({
    fromDate: input.fromDate,
    toDate: input.toDate,
    frequency: input.frequency,
    specificDays: input.specificDays ?? undefined,
    usState: input.usState,
  });

  const preview = previewMultiBatchRows({
    pickupDates,
    pickupHours: input.pickupHours,
    usState: input.usState,
    closePattern: input.closePattern,
    openAt: input.openAt ?? null,
    now: input.now ?? new Date(),
  });

  const { validCount, skippedCount } = summarizeMultiBatchPreview(preview);
  return { preview, validCount, skippedCount };
}
"use client";

import { useState } from "react";

import type { PickupDayOfWeek, PickupHoursWindow } from "@/lib/pickup-location/types";
import { PICKUP_DAYS_OF_WEEK } from "@/lib/pickup-location/types";
import {
  mergeQuickApplyHours,
  QUICK_APPLY_EVERY_DAY,
  QUICK_APPLY_WEEKDAYS,
  QUICK_APPLY_WEEKEND,
} from "@/lib/pickup-location/quick-apply-hours";

const DAY_LABELS: Record<PickupDayOfWeek, string> = {
  monday: "Monday",
  tuesday: "Tuesday",
  wednesday: "Wednesday",
  thursday: "Thursday",
  friday: "Friday",
  saturday: "Saturday",
  sunday: "Sunday",
};

const DAY_CHIP_LABELS: Record<PickupDayOfWeek, string> = {
  monday: "Mon",
  tuesday: "Tue",
  wednesday: "Wed",
  thursday: "Thu",
  friday: "Fri",
  saturday: "Sat",
  sunday: "Sun",
};

type Props = {
  value: PickupHoursWindow[];
  onChange: (next: PickupHoursWindow[]) => void;
  error?: string;
};

function dayChipClass(selected: boolean): string {
  const base =
    "min-h-11 min-w-11 shrink-0 rounded-md border px-3 text-sm font-semibold transition-colors";
  if (selected) {
    return `${base} border-primary bg-primary/10 text-primary`;
  }
  return `${base} border-neutral-200 bg-white text-neutral-700`;
}

export function PickupHoursEditor({ value, onChange, error }: Props) {
  const [quickDays, setQuickDays] = useState<Set<PickupDayOfWeek>>(
    () => new Set(QUICK_APPLY_WEEKDAYS),
  );
  const [quickStart, setQuickStart] = useState("09:00");
  const [quickEnd, setQuickEnd] = useState("17:00");

  function updateRow(index: number, patch: Partial<PickupHoursWindow>) {
    const next = value.map((row, i) =>
      i === index ? { ...row, ...patch } : row,
    );
    onChange(next);
  }

  function removeRow(index: number) {
    onChange(value.filter((_, i) => i !== index));
  }

  function addRow() {
    onChange([
      ...value,
      { day_of_week: "saturday", start_time: "09:00", end_time: "12:00" },
    ]);
  }

  function setQuickDayPreset(days: readonly PickupDayOfWeek[]) {
    setQuickDays(new Set(days));
  }

  function toggleQuickDay(day: PickupDayOfWeek) {
    setQuickDays((prev) => {
      const next = new Set(prev);
      if (next.has(day)) {
        next.delete(day);
      } else {
        next.add(day);
      }
      return next;
    });
  }

  function handleQuickApply() {
    if (quickDays.size === 0) return;
    onChange(
      mergeQuickApplyHours(value, [...quickDays], quickStart, quickEnd),
    );
  }

  return (
    <div className="flex flex-col gap-3">
      <p className="text-sm font-semibold text-neutral-900">Pickup hours</p>
      <p className="text-sm text-neutral-500">
        Weekly recurring windows in your local timezone.
      </p>

      <section
        className="flex flex-col gap-3 rounded-md border border-neutral-200 bg-neutral-50 p-3"
        aria-labelledby="quick-apply-heading"
      >
        <div>
          <p id="quick-apply-heading" className="text-sm font-semibold text-neutral-900">
            Quick apply
          </p>
          <p className="text-sm text-neutral-500">
            Set the same hours on multiple days at once.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            className="min-h-11 rounded-md border border-neutral-200 bg-white px-3 text-sm font-semibold text-neutral-800"
            onClick={() => setQuickDayPreset(QUICK_APPLY_WEEKDAYS)}
          >
            Weekdays
          </button>
          <button
            type="button"
            className="min-h-11 rounded-md border border-neutral-200 bg-white px-3 text-sm font-semibold text-neutral-800"
            onClick={() => setQuickDayPreset(QUICK_APPLY_WEEKEND)}
          >
            Weekend
          </button>
          <button
            type="button"
            className="min-h-11 rounded-md border border-neutral-200 bg-white px-3 text-sm font-semibold text-neutral-800"
            onClick={() => setQuickDayPreset(QUICK_APPLY_EVERY_DAY)}
          >
            Every day
          </button>
        </div>

        <div className="flex flex-wrap gap-2" role="group" aria-label="Days to apply">
          {PICKUP_DAYS_OF_WEEK.map((day) => (
            <button
              key={day}
              type="button"
              className={dayChipClass(quickDays.has(day))}
              aria-pressed={quickDays.has(day)}
              onClick={() => toggleQuickDay(day)}
            >
              {DAY_CHIP_LABELS[day]}
            </button>
          ))}
        </div>

        <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-2">
          <input
            type="time"
            className="h-11 rounded-md border border-neutral-200 bg-white px-2 text-base"
            value={quickStart}
            onChange={(e) => setQuickStart(e.target.value)}
            aria-label="Quick apply start time"
          />
          <span className="text-sm text-neutral-500">to</span>
          <input
            type="time"
            className="h-11 rounded-md border border-neutral-200 bg-white px-2 text-base"
            value={quickEnd}
            onChange={(e) => setQuickEnd(e.target.value)}
            aria-label="Quick apply end time"
          />
        </div>

        <button
          type="button"
          className="min-h-11 w-full rounded-md bg-primary text-sm font-semibold text-white disabled:opacity-50"
          onClick={handleQuickApply}
          disabled={quickDays.size === 0}
        >
          Apply to selected days
        </button>
      </section>

      {value.map((row, index) => (
        <div
          key={`${row.day_of_week}-${index}`}
          className="flex flex-col gap-2 rounded-md border border-neutral-200 bg-white p-3"
        >
          <label className="text-sm font-medium text-neutral-700">
            {DAY_LABELS[row.day_of_week]}
            <select
              className="mt-1 h-11 w-full rounded-md border border-neutral-200 px-3 text-base"
              value={row.day_of_week}
              onChange={(e) =>
                updateRow(index, {
                  day_of_week: e.target.value as PickupDayOfWeek,
                })
              }
            >
              {PICKUP_DAYS_OF_WEEK.map((day) => (
                <option key={day} value={day}>
                  {DAY_LABELS[day]}
                </option>
              ))}
            </select>
          </label>
          <div className="grid grid-cols-[1fr_auto_1fr_auto] items-center gap-2">
            <input
              type="time"
              className="h-11 rounded-md border border-neutral-200 px-2 text-base"
              value={row.start_time}
              onChange={(e) => updateRow(index, { start_time: e.target.value })}
              aria-label="Start time"
            />
            <span className="text-sm text-neutral-500">to</span>
            <input
              type="time"
              className="h-11 rounded-md border border-neutral-200 px-2 text-base"
              value={row.end_time}
              onChange={(e) => updateRow(index, { end_time: e.target.value })}
              aria-label="End time"
            />
            <button
              type="button"
              className="min-h-11 min-w-11 text-sm font-medium text-danger"
              onClick={() => removeRow(index)}
            >
              Remove
            </button>
          </div>
        </div>
      ))}
      <button
        type="button"
        onClick={addRow}
        className="min-h-11 w-full rounded-md border border-dashed border-neutral-300 text-sm font-semibold text-primary"
      >
        + Add another day
      </button>
      {error ? (
        <p className="text-sm text-danger" role="alert">
          {error}
        </p>
      ) : null}
    </div>
  );
}
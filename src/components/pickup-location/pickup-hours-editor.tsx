"use client";

import type { PickupDayOfWeek, PickupHoursWindow } from "@/lib/pickup-location/types";
import { PICKUP_DAYS_OF_WEEK } from "@/lib/pickup-location/types";

const DAY_LABELS: Record<PickupDayOfWeek, string> = {
  monday: "Monday",
  tuesday: "Tuesday",
  wednesday: "Wednesday",
  thursday: "Thursday",
  friday: "Friday",
  saturday: "Saturday",
  sunday: "Sunday",
};

type Props = {
  value: PickupHoursWindow[];
  onChange: (next: PickupHoursWindow[]) => void;
  error?: string;
};

export function PickupHoursEditor({ value, onChange, error }: Props) {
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

  return (
    <div className="flex flex-col gap-3">
      <p className="text-sm font-semibold text-neutral-900">Pickup hours</p>
      <p className="text-sm text-neutral-500">
        Weekly recurring windows in your local timezone.
      </p>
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
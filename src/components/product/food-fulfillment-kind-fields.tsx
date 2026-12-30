"use client";

import type { FoodFulfillmentKind } from "@prisma/client";

type Props = {
  value: FoodFulfillmentKind | null;
  onChange: (value: FoodFulfillmentKind | null) => void;
  error?: string;
};

export function FoodFulfillmentKindFields({ value, onChange, error }: Props) {
  return (
    <fieldset className="flex flex-col gap-2">
      <legend className="text-sm font-semibold text-neutral-900">
        Food fulfillment
      </legend>
      <p className="text-xs text-neutral-500">
        Recommended before your first listing. Guides batch presets and member
        copy.
      </p>
      <label className="flex min-h-11 items-center gap-2 rounded-md border border-neutral-200 bg-white px-3">
        <input
          type="radio"
          name="foodFulfillmentKind"
          checked={value === "ready_now"}
          onChange={() => onChange("ready_now")}
        />
        <span className="text-sm">Ready now</span>
      </label>
      <label className="flex min-h-11 items-center gap-2 rounded-md border border-neutral-200 bg-white px-3">
        <input
          type="radio"
          name="foodFulfillmentKind"
          checked={value === "made_for_pickup"}
          onChange={() => onChange("made_for_pickup")}
        />
        <span className="text-sm">Made for pickup</span>
      </label>
      <label className="flex min-h-11 items-center gap-2 rounded-md border border-neutral-200 bg-white px-3">
        <input
          type="radio"
          name="foodFulfillmentKind"
          checked={value == null}
          onChange={() => onChange(null)}
        />
        <span className="text-sm">Not set yet (legacy)</span>
      </label>
      {error ? <p className="text-sm text-danger">{error}</p> : null}
    </fieldset>
  );
}
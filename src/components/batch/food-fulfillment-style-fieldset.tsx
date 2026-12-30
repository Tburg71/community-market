"use client";

import type { FoodFulfillmentKind } from "@prisma/client";

import type { FoodListingStyle } from "@/lib/product/food-fulfillment-kind";

type Props = {
  value: FoodListingStyle;
  onChange?: (value: FoodListingStyle) => void;
  readOnlyKind?: FoodFulfillmentKind | null;
};

export function FoodFulfillmentStyleFieldset({
  value,
  onChange,
  readOnlyKind,
}: Props) {
  const locked = readOnlyKind != null;

  return (
    <fieldset className="flex flex-col gap-2">
      <legend className="text-sm font-semibold">Fulfillment style</legend>
      {locked ? (
        <p className="text-xs text-neutral-600">
          Set on the product — {readOnlyKind === "ready_now" ? "Ready now" : "Made for pickup"}.
        </p>
      ) : (
        <p className="text-xs text-neutral-600">
          Choose how buyers receive this food listing.
        </p>
      )}
      <label className="flex min-h-11 items-center gap-2 rounded-md border border-neutral-200 bg-white px-3">
        <input
          type="radio"
          name="foodFulfillmentStyle"
          checked={value === "ready_now"}
          disabled={locked && readOnlyKind !== "ready_now"}
          onChange={() => onChange?.("ready_now")}
        />
        <span className="text-sm">Ready now</span>
      </label>
      <label className="flex min-h-11 items-center gap-2 rounded-md border border-neutral-200 bg-white px-3">
        <input
          type="radio"
          name="foodFulfillmentStyle"
          checked={value === "made_for_pickup"}
          disabled={locked && readOnlyKind !== "made_for_pickup"}
          onChange={() => onChange?.("made_for_pickup")}
        />
        <span className="text-sm">Made for pickup</span>
      </label>
    </fieldset>
  );
}
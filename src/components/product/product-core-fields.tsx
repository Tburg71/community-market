"use client";

import { ProductGrouping, SizeUnit } from "@prisma/client";

import { TextField } from "@/components/ui/text-field";

const FOOD_UNITS: SizeUnit[] = [
  "oz",
  "lb",
  "g",
  "kg",
  "ml",
  "l",
  "fl_oz",
  "gal",
  "half_gallon",
  "pint",
  "quart",
  "each",
  "dozen",
  "half_dozen",
  "other",
];

const LIVESTOCK_UNITS: SizeUnit[] = ["each", "dozen", "other"];

export type ProductCoreValues = {
  name: string;
  description: string;
  grouping: ProductGrouping;
  sizeValue: string;
  sizeUnit: SizeUnit;
  sizeUnitNote: string;
  priceDollars: string;
  acceptTrade: boolean;
  auctionEnabled: boolean;
};

type Props = {
  values: ProductCoreValues;
  onChange: (values: ProductCoreValues) => void;
  fieldErrors: Record<string, string>;
};

export function ProductCoreFields({ values, onChange, fieldErrors }: Props) {
  const units =
    values.grouping === "livestock" ? LIVESTOCK_UNITS : FOOD_UNITS;

  return (
    <>
      <fieldset className="flex flex-col gap-2">
        <legend className="text-sm font-semibold text-neutral-900">
          Grouping <span className="text-danger">*</span>
        </legend>
        <label className="flex min-h-11 items-center gap-2 rounded-md border border-neutral-200 bg-white px-3">
          <input
            type="radio"
            name="grouping"
            data-field="grouping"
            checked={values.grouping === "food"}
            onChange={() =>
              onChange({
                ...values,
                grouping: "food",
                sizeUnit:
                  values.sizeUnit === "each" ? "lb" : values.sizeUnit,
              })
            }
          />
          <span className="text-sm">Food</span>
        </label>
        <label className="flex min-h-11 items-center gap-2 rounded-md border border-neutral-200 bg-white px-3">
          <input
            type="radio"
            name="grouping"
            checked={values.grouping === "livestock"}
            onChange={() =>
              onChange({ ...values, grouping: "livestock", sizeUnit: "each" })
            }
          />
          <span className="text-sm">Livestock</span>
        </label>
      </fieldset>

      <TextField
        label="Product name"
        required
        name="name"
        value={values.name}
        onChange={(e) => onChange({ ...values, name: e.target.value })}
        error={fieldErrors.name}
      />

      <label className="flex flex-col gap-1 text-sm">
        <span className="font-semibold text-neutral-900">Description</span>
        <textarea
          className="min-h-24 rounded-md border border-neutral-200 bg-white px-3 py-2"
          value={values.description}
          onChange={(e) =>
            onChange({ ...values, description: e.target.value })
          }
        />
      </label>

      <div className="grid grid-cols-2 gap-2">
        <TextField
          label="Size"
          required
          inputMode="decimal"
          name="sizeValue"
          value={values.sizeValue}
          onChange={(e) => onChange({ ...values, sizeValue: e.target.value })}
          error={fieldErrors.sizeValue}
        />
        <label className="flex flex-col gap-1 text-sm">
          <span className="font-semibold text-neutral-900">Unit</span>
          <select
            data-field="sizeUnit"
            className="min-h-11 rounded-md border border-neutral-200 bg-white px-3"
            value={values.sizeUnit}
            onChange={(e) =>
              onChange({
                ...values,
                sizeUnit: e.target.value as SizeUnit,
              })
            }
          >
            {units.map((unit) => (
              <option key={unit} value={unit}>
                {unit}
              </option>
            ))}
          </select>
        </label>
      </div>

      {values.sizeUnit === "other" ? (
        <TextField
          label="Unit note"
          required
          name="sizeUnitNote"
          value={values.sizeUnitNote}
          onChange={(e) =>
            onChange({ ...values, sizeUnitNote: e.target.value })
          }
          error={fieldErrors.sizeUnitNote}
        />
      ) : null}

      <div className="flex flex-col gap-1">
        <TextField
          label="Price ($)"
          inputMode="decimal"
          name="priceDollars"
          value={values.priceDollars}
          onChange={(e) =>
            onChange({ ...values, priceDollars: e.target.value })
          }
          error={fieldErrors.priceDollars ?? fieldErrors.priceCents}
        />
        <p className="text-xs text-neutral-500">Leave blank for trade-only.</p>
      </div>

      <label className="flex min-h-11 items-center gap-2 text-sm">
        <input
          type="checkbox"
          data-field="acceptTrade"
          checked={values.acceptTrade}
          onChange={(e) =>
            onChange({ ...values, acceptTrade: e.target.checked })
          }
        />
        Accept trade
      </label>

      <label className="flex min-h-11 items-center gap-2 text-sm">
        <input
          type="checkbox"
          data-field="auctionEnabled"
          checked={values.auctionEnabled}
          onChange={(e) =>
            onChange({ ...values, auctionEnabled: e.target.checked })
          }
        />
        Enable bid (auction) on batches
      </label>
    </>
  );
}
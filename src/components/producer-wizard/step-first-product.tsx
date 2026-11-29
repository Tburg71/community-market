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

export type ProductStepValues = {
  name: string;
  description: string;
  grouping: ProductGrouping;
  sizeValue: string;
  sizeUnit: SizeUnit;
  sizeUnitNote: string;
  priceDollars: string;
  acceptTrade: boolean;
};

type FieldErrors = Record<string, string>;

type Props = {
  values: ProductStepValues;
  onChange: (values: ProductStepValues) => void;
  fieldErrors: FieldErrors;
};

export function StepFirstProduct({ values, onChange, fieldErrors }: Props) {
  const units =
    values.grouping === "livestock" ? LIVESTOCK_UNITS : FOOD_UNITS;

  return (
    <>
      <p className="text-sm text-neutral-700">
        Add the basics for your first listing. You can add photos and delivery
        settings later.
      </p>
      <fieldset className="flex flex-col gap-2">
        <legend className="text-sm font-semibold text-neutral-900">
          Grouping <span className="text-danger">*</span>
        </legend>
        <label className="flex min-h-11 items-center gap-2 rounded-md border border-neutral-200 bg-white px-3">
          <input
            type="radio"
            name="grouping"
            checked={values.grouping === "food"}
            onChange={() =>
              onChange({
                ...values,
                grouping: "food",
                sizeUnit: values.sizeUnit === "each" ? "lb" : values.sizeUnit,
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
        name="name"
        required
        value={values.name}
        onChange={(e) => onChange({ ...values, name: e.target.value })}
        error={fieldErrors.name}
      />
      <TextField
        label="Description (optional)"
        name="description"
        value={values.description}
        onChange={(e) => onChange({ ...values, description: e.target.value })}
      />
      <div className="grid grid-cols-2 gap-3">
        <TextField
          label="Size"
          name="sizeValue"
          required
          inputMode="decimal"
          value={values.sizeValue}
          onChange={(e) => onChange({ ...values, sizeValue: e.target.value })}
          error={fieldErrors.sizeValue}
        />
        <div className="flex flex-col gap-2">
          <label htmlFor="sizeUnit" className="text-sm font-semibold">
            Unit <span className="text-danger">*</span>
          </label>
          <select
            id="sizeUnit"
            className={`h-11 rounded-md border bg-white px-3 text-base ${
              fieldErrors.sizeUnit ? "border-danger" : "border-neutral-200"
            }`}
            value={values.sizeUnit}
            onChange={(e) =>
              onChange({ ...values, sizeUnit: e.target.value as SizeUnit })
            }
          >
            {units.map((unit) => (
              <option key={unit} value={unit}>
                {unit}
              </option>
            ))}
          </select>
        </div>
      </div>
      {values.sizeUnit === "other" ? (
        <TextField
          label="Unit note"
          name="sizeUnitNote"
          required
          value={values.sizeUnitNote}
          onChange={(e) =>
            onChange({ ...values, sizeUnitNote: e.target.value })
          }
          error={fieldErrors.sizeUnitNote}
        />
      ) : null}
      <TextField
        label="Price (optional)"
        name="price"
        inputMode="decimal"
        value={values.priceDollars}
        onChange={(e) => onChange({ ...values, priceDollars: e.target.value })}
        placeholder="12.00"
        error={fieldErrors.priceCents}
      />
      <label className="flex min-h-11 items-center gap-2 text-sm text-neutral-900">
        <input
          type="checkbox"
          checked={values.acceptTrade}
          onChange={(e) =>
            onChange({ ...values, acceptTrade: e.target.checked })
          }
        />
        Accept trade offers
      </label>
    </>
  );
}
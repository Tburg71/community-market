"use client";

import { BatchMode } from "@prisma/client";

import { TextField } from "@/components/ui/text-field";
import type { MtoListingClosePattern } from "@/lib/batch/types";

export type BatchStepValues = {
  mode: BatchMode;
  productionQuantity: string;
  pickupDate: string;
  leadTimeDays: string;
  maxUnitsPerPickupDay: string;
  maxPickupDaysAhead: string;
  closePattern: "24h_before" | "12h_before" | MtoListingClosePattern;
  productId: string;
  pickupLocationId: string;
};

type PickupLocationOption = { id: string; label: string };
type ProductOption = { id: string; name: string };

type FieldErrors = Record<string, string>;

type Props = {
  values: BatchStepValues;
  onChange: (values: BatchStepValues) => void;
  fieldErrors: FieldErrors;
  products: ProductOption[];
  locations: PickupLocationOption[];
};

export function StepFirstBatch({
  values,
  onChange,
  fieldErrors,
  products,
  locations,
}: Props) {
  const isMto = values.mode === "made_to_order";

  return (
    <>
      <p className="text-sm text-neutral-700">
        Schedule your first batch so members can start ordering. You can refine
        patterns and multi-day batches later.
      </p>
      <div className="flex flex-col gap-2">
        <label htmlFor="productId" className="text-sm font-semibold">
          Product
        </label>
        <select
          id="productId"
          className="h-11 rounded-md border border-neutral-200 bg-white px-3"
          value={values.productId}
          onChange={(e) => onChange({ ...values, productId: e.target.value })}
        >
          {products.map((p) => (
            <option key={p.id} value={p.id}>
              {p.name}
            </option>
          ))}
        </select>
      </div>
      <div className="flex flex-col gap-2">
        <label htmlFor="pickupLocationId" className="text-sm font-semibold">
          Pickup location
        </label>
        <select
          id="pickupLocationId"
          className="h-11 rounded-md border border-neutral-200 bg-white px-3"
          value={values.pickupLocationId}
          onChange={(e) =>
            onChange({ ...values, pickupLocationId: e.target.value })
          }
        >
          {locations.map((l) => (
            <option key={l.id} value={l.id}>
              {l.label}
            </option>
          ))}
        </select>
      </div>
      <fieldset className="flex flex-col gap-2">
        <legend className="text-sm font-semibold">Batch mode</legend>
        <label className="flex min-h-11 items-center gap-2 rounded-md border border-neutral-200 bg-white px-3">
          <input
            type="radio"
            name="batchMode"
            checked={values.mode === "batch"}
            onChange={() =>
              onChange({
                ...values,
                mode: "batch",
                closePattern: "24h_before",
              })
            }
          />
          <span className="text-sm">Batch (fixed quantity)</span>
        </label>
        <label className="flex min-h-11 items-center gap-2 rounded-md border border-neutral-200 bg-white px-3">
          <input
            type="radio"
            name="batchMode"
            checked={values.mode === "made_to_order"}
            onChange={() =>
              onChange({
                ...values,
                mode: "made_to_order",
                closePattern: "60d_after_open",
              })
            }
          />
          <span className="text-sm">Made to order</span>
        </label>
      </fieldset>
      {values.mode === "batch" ? (
        <TextField
          label="Quantity"
          name="productionQuantity"
          required
          inputMode="numeric"
          value={values.productionQuantity}
          onChange={(e) =>
            onChange({ ...values, productionQuantity: e.target.value })
          }
          error={fieldErrors.productionQuantity}
        />
      ) : (
        <>
          <TextField
            label="Lead time (days)"
            name="leadTimeDays"
            required
            inputMode="numeric"
            value={values.leadTimeDays}
            onChange={(e) =>
              onChange({ ...values, leadTimeDays: e.target.value })
            }
            error={fieldErrors.leadTimeDays}
          />
          <p className="text-sm text-neutral-600">
            Members can pick up earliest this many calendar days after they
            order.
          </p>
          <TextField
            label="Safety cap (optional)"
            name="productionQuantity"
            inputMode="numeric"
            value={values.productionQuantity}
            onChange={(e) =>
              onChange({ ...values, productionQuantity: e.target.value })
            }
            error={fieldErrors.productionQuantity}
          />
          <TextField
            label="Max units per pickup day (optional)"
            name="maxUnitsPerPickupDay"
            inputMode="numeric"
            value={values.maxUnitsPerPickupDay}
            onChange={(e) =>
              onChange({ ...values, maxUnitsPerPickupDay: e.target.value })
            }
            error={fieldErrors.maxUnitsPerPickupDay}
          />
          <TextField
            label="Max pickup days ahead (optional)"
            name="maxPickupDaysAhead"
            inputMode="numeric"
            value={values.maxPickupDaysAhead}
            onChange={(e) =>
              onChange({ ...values, maxPickupDaysAhead: e.target.value })
            }
            error={fieldErrors.maxPickupDaysAhead}
          />
          <p className="text-sm text-neutral-600">
            Leave blank to use the community default (60 days).
          </p>
        </>
      )}
      {!isMto ? (
        <TextField
          label="Pickup date"
          name="pickupDate"
          type="date"
          required
          value={values.pickupDate}
          onChange={(e) => onChange({ ...values, pickupDate: e.target.value })}
          error={fieldErrors.pickupDate}
        />
      ) : null}
      <div className="flex flex-col gap-2">
        <label htmlFor="closePattern" className="text-sm font-semibold">
          {isMto ? "Listing closes" : "Orders close"}
        </label>
        <select
          id="closePattern"
          className="h-11 rounded-md border border-neutral-200 bg-white px-3"
          value={values.closePattern}
          onChange={(e) =>
            onChange({
              ...values,
              closePattern: e.target.value as BatchStepValues["closePattern"],
            })
          }
        >
          {isMto ? (
            <>
              <option value="30d_after_open">30 days after listing opens</option>
              <option value="60d_after_open">60 days after listing opens</option>
              <option value="90d_after_open">90 days after listing opens</option>
            </>
          ) : (
            <>
              <option value="24h_before">24 hours before pickup</option>
              <option value="12h_before">12 hours before pickup</option>
            </>
          )}
        </select>
      </div>
    </>
  );
}
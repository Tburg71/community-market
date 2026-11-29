"use client";

import { PickupHoursEditor } from "@/components/pickup-location/pickup-hours-editor";
import { TextField } from "@/components/ui/text-field";
import type { PickupHoursWindow } from "@/lib/pickup-location/types";
import { US_STATE_CODES } from "@/lib/us-states";

export type PickupStepValues = {
  label: string;
  streetAddress: string;
  city: string;
  state: string;
  postalCode: string;
  notes: string;
  pickupHours: PickupHoursWindow[];
};

type FieldErrors = Record<string, string>;

type Props = {
  values: PickupStepValues;
  onChange: (values: PickupStepValues) => void;
  fieldErrors: FieldErrors;
};

export function StepPickupLocation({ values, onChange, fieldErrors }: Props) {
  return (
    <>
      <p className="text-sm text-neutral-700">
        Where will buyers pick up your products? You can add more locations
        later.
      </p>
      <TextField
        label="Label (optional)"
        name="label"
        value={values.label}
        onChange={(e) => onChange({ ...values, label: e.target.value })}
        placeholder="The farm stand"
      />
      <TextField
        label="Street address"
        name="streetAddress"
        required
        value={values.streetAddress}
        onChange={(e) => onChange({ ...values, streetAddress: e.target.value })}
        error={fieldErrors.streetAddress}
      />
      <TextField
        label="City"
        name="city"
        required
        value={values.city}
        onChange={(e) => onChange({ ...values, city: e.target.value })}
        error={fieldErrors.city}
      />
      <div className="grid grid-cols-2 gap-3">
        <div className="flex flex-col gap-2">
          <label htmlFor="wizard-state" className="text-sm font-semibold">
            State <span className="text-danger">*</span>
          </label>
          <select
            id="wizard-state"
            required
            className={`h-11 rounded-md border bg-white px-3 text-base ${
              fieldErrors.state ? "border-danger" : "border-neutral-200"
            }`}
            value={values.state}
            onChange={(e) => onChange({ ...values, state: e.target.value })}
          >
            <option value="">Select</option>
            {US_STATE_CODES.map((code) => (
              <option key={code} value={code}>
                {code}
              </option>
            ))}
          </select>
          {fieldErrors.state ? (
            <p className="text-sm text-danger">{fieldErrors.state}</p>
          ) : null}
        </div>
        <TextField
          label="ZIP"
          name="postalCode"
          required
          inputMode="numeric"
          maxLength={5}
          value={values.postalCode}
          onChange={(e) => onChange({ ...values, postalCode: e.target.value })}
          error={fieldErrors.postalCode}
        />
      </div>
      <PickupHoursEditor
        value={values.pickupHours}
        onChange={(pickupHours) => onChange({ ...values, pickupHours })}
        error={fieldErrors.pickupHours}
      />
      <TextField
        label="Notes (optional)"
        name="notes"
        value={values.notes}
        onChange={(e) => onChange({ ...values, notes: e.target.value })}
      />
    </>
  );
}
"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useRef, useState } from "react";

import { MemberInlineSubmitError } from "@/components/layout/member-sticky-cta-bar";
import {
  ProducerStickyCtaBar,
  producerFormFooterStackHeightRem,
  producerStickyCtaContentPaddingStyle,
  useMemberStickyCtaErrorScroll,
} from "@/components/layout/producer-sticky-cta-bar";
import { PickupHoursEditor } from "@/components/pickup-location/pickup-hours-editor";
import { TextField } from "@/components/ui/text-field";
import type { PickupHoursWindow } from "@/lib/pickup-location/types";
import type { PickupLocationDto } from "@/lib/pickup-location/serialize";
import { US_STATE_CODES } from "@/lib/us-states";

type FormProps = {
  mode: "create" | "edit";
  initial?: PickupLocationDto;
  canDelete?: boolean;
};

type FieldErrors = Record<string, string>;

function flattenApiErrors(details: {
  fieldErrors?: Record<string, string[]>;
}): FieldErrors {
  const out: FieldErrors = {};
  for (const [key, messages] of Object.entries(details.fieldErrors ?? {})) {
    if (messages?.[0]) out[key] = messages[0];
  }
  return out;
}

export function PickupLocationForm({
  mode,
  initial,
  canDelete = false,
}: FormProps) {
  const router = useRouter();
  const [label, setLabel] = useState(initial?.label ?? "");
  const [streetAddress, setStreetAddress] = useState(
    initial?.streetAddress ?? "",
  );
  const [city, setCity] = useState(initial?.city ?? "");
  const [state, setState] = useState(initial?.state ?? "");
  const [postalCode, setPostalCode] = useState(initial?.postalCode ?? "");
  const [notes, setNotes] = useState(initial?.notes ?? "");
  const [pickupHours, setPickupHours] = useState<PickupHoursWindow[]>(
    initial?.pickupHours?.length
      ? initial.pickupHours
      : [{ day_of_week: "saturday", start_time: "09:00", end_time: "12:00" }],
  );
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const title = label.trim() || (mode === "create" ? "New pickup location" : "Pickup location");

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    setFormError(null);
    setFieldErrors({});

    const body = {
      label: label.trim() || null,
      streetAddress: streetAddress.trim(),
      city: city.trim(),
      state: state.trim(),
      postalCode: postalCode.trim(),
      notes: notes.trim() || null,
      pickupHours,
    };

    const url =
      mode === "create"
        ? "/api/pickup-locations"
        : `/api/pickup-locations/${initial?.id}`;
    const method = mode === "create" ? "POST" : "PATCH";

    const response = await fetch(url, {
      method,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });

    setSubmitting(false);

    if (response.ok) {
      router.push("/producer/settings/locations");
      router.refresh();
      return;
    }

    const payload: {
      error?: string;
      details?: { fieldErrors?: Record<string, string[]> };
      batches?: unknown[];
    } = await response.json().catch(() => ({}));

    if (response.status === 422 && payload.details) {
      setFieldErrors(flattenApiErrors(payload.details));
      return;
    }

    setFormError(payload.error ?? "Something went wrong. Try again.");
  }

  async function handleDelete() {
    if (!initial?.id) return;
    if (!window.confirm("Remove this pickup location?")) return;

    setDeleting(true);
    setFormError(null);

    const response = await fetch(`/api/pickup-locations/${initial.id}`, {
      method: "DELETE",
    });

    setDeleting(false);

    if (response.ok) {
      router.push("/producer/settings/locations");
      router.refresh();
      return;
    }

    const payload: {
      error?: string;
      batches?: { id: string; status: string }[];
    } = await response.json().catch(() => ({}));

    if (response.status === 409 && payload.batches?.length) {
      setFormError(
        `Cannot delete: ${payload.batches.length} active batch(es) use this location.`,
      );
      return;
    }

    setFormError(payload.error ?? "Could not delete this location.");
  }

  const submitErrorRef = useRef<HTMLDivElement>(null);
  useMemberStickyCtaErrorScroll(formError, submitErrorRef);

  const footerButtonRows = canDelete ? 2 : 1;

  return (
    <form
      onSubmit={handleSubmit}
      className="flex flex-1 flex-col gap-6 p-4"
      style={producerStickyCtaContentPaddingStyle(false, {
        stickyStackRem: producerFormFooterStackHeightRem(footerButtonRows),
      })}
    >
      <div className="flex items-center gap-3">
        <Link
          href="/producer/settings/locations"
          className="min-h-11 min-w-11 flex items-center justify-center text-primary"
          aria-label="Back to pickup locations"
        >
          ←
        </Link>
        <h1 className="text-lg font-semibold text-neutral-900">{title}</h1>
      </div>

      <TextField
        label="Label"
        name="label"
        value={label}
        onChange={(e) => setLabel(e.target.value)}
        placeholder="The farm stand"
      />

      <div className="flex flex-col gap-4">
        <p className="text-sm font-semibold text-neutral-900">Address</p>
        <TextField
          label="Street"
          name="streetAddress"
          required
          value={streetAddress}
          onChange={(e) => setStreetAddress(e.target.value)}
          error={fieldErrors.streetAddress}
        />
        <TextField
          label="City"
          name="city"
          required
          value={city}
          onChange={(e) => setCity(e.target.value)}
          error={fieldErrors.city}
        />
        <div className="grid grid-cols-2 gap-3">
          <div className="flex flex-col gap-2">
            <label htmlFor="state" className="text-sm font-semibold">
              State <span className="text-danger">*</span>
            </label>
            <select
              id="state"
              required
              className={`h-11 rounded-md border bg-white px-3 text-base ${
                fieldErrors.state ? "border-danger" : "border-neutral-200"
              }`}
              value={state}
              onChange={(e) => setState(e.target.value)}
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
            value={postalCode}
            onChange={(e) => setPostalCode(e.target.value)}
            error={fieldErrors.postalCode}
          />
        </div>
      </div>

      <PickupHoursEditor
        value={pickupHours}
        onChange={setPickupHours}
        error={fieldErrors.pickupHours}
      />

      <TextField
        label="Notes"
        name="notes"
        value={notes}
        onChange={(e) => setNotes(e.target.value)}
        placeholder="Enter through the side gate."
      />

      {formError ? (
        <MemberInlineSubmitError ref={submitErrorRef}>
          {formError}
        </MemberInlineSubmitError>
      ) : null}

      <ProducerStickyCtaBar>
        {canDelete ? (
          <button
            type="button"
            disabled={deleting || submitting}
            onClick={handleDelete}
            className="min-h-11 w-full rounded-md border border-danger text-sm font-semibold text-danger disabled:opacity-50"
          >
            {deleting ? "Deleting…" : "Delete location"}
          </button>
        ) : null}
        <button
          type="submit"
          disabled={submitting || deleting}
          className="min-h-11 w-full rounded-md bg-primary text-sm font-semibold text-white disabled:opacity-50"
        >
          {submitting ? "Saving…" : "Save"}
        </button>
      </ProducerStickyCtaBar>
    </form>
  );
}
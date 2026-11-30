"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";

import { ZipTagInput } from "@/components/delivery-config/zip-tag-input";
import type { DeliveryConfigDto } from "@/lib/delivery-config/serialize";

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

function centsToDisplay(cents: number | null): string {
  if (cents === null) return "";
  return (cents / 100).toFixed(2);
}

function parseFeeInput(raw: string): number | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;
  const value = Number.parseFloat(trimmed);
  if (Number.isNaN(value) || value < 0) return null;
  return Math.round(value * 100);
}

type DeliveryDefaultsFormProps = {
  initial: DeliveryConfigDto;
};

export function DeliveryDefaultsForm({ initial }: DeliveryDefaultsFormProps) {
  const router = useRouter();
  const [deliveryAvailableDefault, setDeliveryAvailableDefault] = useState(
    initial.deliveryAvailableDefault,
  );
  const [zips, setZips] = useState<string[]>(initial.deliveryRadiusZips ?? []);
  const [feeDisplay, setFeeDisplay] = useState(centsToDisplay(initial.deliveryFeeCents));
  const [formError, setFormError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [saving, setSaving] = useState(false);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setFormError(null);
    setFieldErrors({});
    const feeCents = parseFeeInput(feeDisplay);
    if (feeDisplay.trim() && feeCents === null) {
      setFormError("Enter a valid fee or leave blank for free delivery");
      return;
    }

    setSaving(true);
    const response = await fetch("/api/producer/delivery-config", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        deliveryAvailableDefault,
        deliveryRadiusZips: zips.length > 0 ? zips : null,
        deliveryFeeCents: feeCents,
      }),
    });
    setSaving(false);

    const payload: {
      error?: string;
      details?: { fieldErrors?: Record<string, string[]> };
    } = await response.json().catch(() => ({}));

    if (!response.ok) {
      if (payload.details) {
        setFieldErrors(flattenApiErrors(payload.details));
      }
      setFormError(payload.error ?? "Could not save delivery defaults");
      return;
    }

    router.refresh();
  }

  return (
    <form className="flex flex-1 flex-col gap-6" onSubmit={onSubmit}>
      <div className="flex items-center gap-2">
        <Link
          href="/producer/settings"
          className="min-h-11 min-w-11 flex items-center justify-center text-primary"
          aria-label="Back to settings"
        >
          ←
        </Link>
        <h1 className="text-lg font-semibold text-neutral-900">
          Delivery defaults
        </h1>
      </div>

      <section className="flex flex-col gap-2">
        <p className="text-xs font-semibold uppercase tracking-wide text-neutral-500">
          Offer delivery
        </p>
        <label className="flex min-h-11 items-start gap-3 text-sm text-neutral-900">
          <input
            type="checkbox"
            className="mt-1"
            checked={deliveryAvailableDefault}
            onChange={(e) => setDeliveryAvailableDefault(e.target.checked)}
          />
          <span>
            Enable delivery for new products
            <span className="mt-1 block text-neutral-600">
              Each product can override this.
            </span>
          </span>
        </label>
      </section>

      <section className="flex flex-col gap-2">
        <p className="text-xs font-semibold uppercase tracking-wide text-neutral-500">
          Delivery area
        </p>
        <p className="text-sm text-neutral-700">ZIP codes you deliver to</p>
        <ZipTagInput zips={zips} onChange={setZips} disabled={saving} />
        {fieldErrors.deliveryRadiusZips ? (
          <p className="text-sm text-danger">{fieldErrors.deliveryRadiusZips}</p>
        ) : null}
      </section>

      <section className="flex flex-col gap-2">
        <p className="text-xs font-semibold uppercase tracking-wide text-neutral-500">
          Delivery fee
        </p>
        <label className="flex flex-col gap-1 text-sm">
          <span className="text-neutral-700">Fee per order</span>
          <div className="flex min-h-11 items-center gap-2 rounded-md border border-neutral-200 bg-white px-3">
            <span className="text-neutral-500">$</span>
            <input
              className="min-h-10 w-full border-0 bg-transparent text-sm outline-none"
              inputMode="decimal"
              placeholder="Leave blank for free"
              value={feeDisplay}
              onChange={(e) => setFeeDisplay(e.target.value)}
            />
          </div>
        </label>
        {fieldErrors.deliveryFeeCents ? (
          <p className="text-sm text-danger">{fieldErrors.deliveryFeeCents}</p>
        ) : null}
      </section>

      <p className="text-sm text-neutral-600">
        Pickup is always available. Delivery is optional.
      </p>

      {formError ? <p className="text-sm text-danger">{formError}</p> : null}

      <button
        type="submit"
        disabled={saving}
        className="flex h-12 w-full items-center justify-center rounded-md bg-primary text-base font-semibold text-white disabled:opacity-60"
      >
        {saving ? "Saving…" : "Save"}
      </button>
    </form>
  );
}
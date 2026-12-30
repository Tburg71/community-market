"use client";

import { BatchMode } from "@prisma/client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useRef, useState } from "react";

import {
  computeMtoOfferingListingSchedule,
  validateBatchCreateScheduleClient,
  validateMtoOfferingListingClient,
} from "@/lib/batch/batch-schedule";
import { computeMtoListingWindowTotalCapacity } from "@/lib/batch/mto-dynamic-capacity";
import type {
  MtoListingClosePattern,
  PickupDerivedClosePattern,
  PickupWindowOverride,
} from "@/lib/batch/types";
import type { PickupDayOfWeek } from "@/lib/pickup-location/types";
import { TextField } from "@/components/ui/text-field";
import {
  type ApiErrorBody,
  focusFirstFormFieldError,
  parseApiValidationErrors,
} from "@/lib/validation/api-field-errors";

const BATCH_CREATE_FIELD_ORDER = [
  "productId",
  "productionQuantity",
  "leadTimeDays",
  "maxUnitsPerPickupDay",
  "maxPickupDaysAhead",
  "pickupLocationId",
  "pickupDate",
  "openAt",
  "closeAt",
] as const;

type ProductOption = { id: string; name: string };
type LocationOption = {
  id: string;
  label: string | null;
  city: string;
  hoursLabel: string;
  usState: string;
  pickupHours: {
    day_of_week: PickupDayOfWeek;
    start_time: string;
    end_time: string;
  }[];
};

type BatchClosePattern = PickupDerivedClosePattern;
type MtoClosePattern = MtoListingClosePattern;

type Props = {
  products: ProductOption[];
  locations: LocationOption[];
  initialProductId?: string;
};

type FieldErrors = Record<string, string>;

export function BatchCreateForm({ products, locations, initialProductId }: Props) {
  const router = useRouter();
  const formRef = useRef<HTMLFormElement>(null);
  const [productId, setProductId] = useState(
    initialProductId ?? products[0]?.id ?? "",
  );
  const [pickupLocationId, setPickupLocationId] = useState(
    locations[0]?.id ?? "",
  );
  const [mode, setMode] = useState<BatchMode>("batch");
  const [productionQuantity, setProductionQuantity] = useState("3");
  const [pickupDate, setPickupDate] = useState("");
  const [leadTimeDays, setLeadTimeDays] = useState("3");
  const [maxUnitsPerPickupDay, setMaxUnitsPerPickupDay] = useState("");
  const [maxPickupDaysAhead, setMaxPickupDaysAhead] = useState("");
  const [closePattern, setClosePattern] = useState<
    BatchClosePattern | MtoClosePattern
  >("24h_before");
  const [explicitCloseLocal, setExplicitCloseLocal] = useState("");
  const [openAtLocal, setOpenAtLocal] = useState("");
  const [overrideMode, setOverrideMode] = useState<"inherit" | "arrange" | "custom">(
    "inherit",
  );
  const [overrideStart, setOverrideStart] = useState("");
  const [overrideEnd, setOverrideEnd] = useState("");
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const selectedLocation = useMemo(
    () => locations.find((l) => l.id === pickupLocationId),
    [locations, pickupLocationId],
  );

  const isMto = mode === "made_to_order";

  const listingCapacityPreview = useMemo(() => {
    if (!isMto || !selectedLocation) return null;
    if (maxUnitsPerPickupDay.trim() === "") return null;
    const perDay = Number.parseInt(maxUnitsPerPickupDay, 10);
    if (!Number.isFinite(perDay) || perDay < 1) return null;
    if (closePattern === "explicit" && !explicitCloseLocal.trim()) {
      return null;
    }
    try {
      const schedule = computeMtoOfferingListingSchedule({
        usState: selectedLocation.usState,
        closePattern: closePattern as MtoClosePattern,
        explicitCloseAt:
          closePattern === "explicit" && explicitCloseLocal
            ? new Date(explicitCloseLocal)
            : null,
        openAt: openAtLocal.trim() ? new Date(openAtLocal) : null,
        now: new Date(),
      });
      const lead = Number.parseInt(leadTimeDays, 10);
      if (!Number.isFinite(lead) || lead < 0) return null;
      const horizon =
        maxPickupDaysAhead.trim() !== ""
          ? Number.parseInt(maxPickupDaysAhead, 10)
          : null;
      return computeMtoListingWindowTotalCapacity({
        usState: selectedLocation.usState,
        listingOpenAt: schedule.openAt,
        listingCloseAt: schedule.closeAt,
        maxUnitsPerPickupDay: perDay,
        pickupHours: selectedLocation.pickupHours,
        leadTimeDays: lead,
        maxPickupDaysAhead: horizon,
        systemMtoMaxPickupDaysAhead: 60,
      });
    } catch {
      return null;
    }
  }, [
    isMto,
    selectedLocation,
    closePattern,
    explicitCloseLocal,
    openAtLocal,
    maxUnitsPerPickupDay,
    leadTimeDays,
    maxPickupDaysAhead,
  ]);

  const listingClosePreview = useMemo(() => {
    if (!isMto || !selectedLocation) return null;
    if (closePattern === "explicit" && !explicitCloseLocal.trim()) {
      return null;
    }
    try {
      const schedule = computeMtoOfferingListingSchedule({
        usState: selectedLocation.usState,
        closePattern: closePattern as MtoClosePattern,
        explicitCloseAt:
          closePattern === "explicit" && explicitCloseLocal
            ? new Date(explicitCloseLocal)
            : null,
        openAt: openAtLocal.trim() ? new Date(openAtLocal) : null,
        now: new Date(),
      });
      return schedule.closeAt.toLocaleString(undefined, {
        dateStyle: "medium",
        timeStyle: "short",
      });
    } catch {
      return null;
    }
  }, [
    isMto,
    selectedLocation,
    closePattern,
    explicitCloseLocal,
    openAtLocal,
  ]);

  async function onSubmit(event: React.FormEvent) {
    event.preventDefault();
    setSubmitError(null);
    setFieldErrors({});

    const localErrors: FieldErrors = {};
    if (isMto) {
      const parsedLead = Number.parseInt(leadTimeDays, 10);
      if (!Number.isFinite(parsedLead) || parsedLead < 0) {
        localErrors.leadTimeDays = "Enter a valid lead time in days";
      }
      if (maxUnitsPerPickupDay.trim() !== "") {
        const cap = Number.parseInt(maxUnitsPerPickupDay, 10);
        if (!Number.isFinite(cap) || cap < 1) {
          localErrors.maxUnitsPerPickupDay = "Must be at least 1 when set";
        }
      }
      if (maxPickupDaysAhead.trim() !== "") {
        const horizon = Number.parseInt(maxPickupDaysAhead, 10);
        if (!Number.isFinite(horizon) || horizon < 1) {
          localErrors.maxPickupDaysAhead = "Must be at least 1 when set";
        }
      }
    }

    let pickupWindowOverride: PickupWindowOverride | null = null;
    if (!isMto) {
      if (overrideMode === "arrange") {
        pickupWindowOverride = { type: "arrange_directly" };
      } else if (overrideMode === "custom" && overrideStart && overrideEnd) {
        pickupWindowOverride = {
          type: "window",
          start_ts: new Date(overrideStart).toISOString(),
          end_ts: new Date(overrideEnd).toISOString(),
        };
      }
    }

    if (selectedLocation) {
      const scheduleErrors = isMto
        ? validateMtoOfferingListingClient({
            usState: selectedLocation.usState,
            closePattern: closePattern as MtoClosePattern,
            explicitCloseLocal,
            openAtLocal,
          })
        : validateBatchCreateScheduleClient({
            pickupDate,
            pickupHours: selectedLocation.pickupHours,
            usState: selectedLocation.usState,
            closePattern: closePattern as BatchClosePattern,
            explicitCloseLocal,
            openAtLocal,
            pickupWindowOverride,
          });
      Object.assign(localErrors, scheduleErrors);
    }

    if (Object.keys(localErrors).length > 0) {
      setFieldErrors(localErrors);
      return;
    }

    setSubmitting(true);

    const body: Record<string, unknown> = {
      productId,
      pickupLocationId,
      mode,
      closePattern,
    };

    if (mode === "batch") {
      body.productionQuantity = Number(productionQuantity);
      body.pickupDate = pickupDate;
    } else {
      body.leadTimeDays = Number.parseInt(leadTimeDays, 10);
      if (maxUnitsPerPickupDay.trim() !== "") {
        body.maxUnitsPerPickupDay = Number.parseInt(maxUnitsPerPickupDay, 10);
      }
      if (maxPickupDaysAhead.trim() !== "") {
        body.maxPickupDaysAhead = Number.parseInt(maxPickupDaysAhead, 10);
      }
    }

    if (closePattern === "explicit" && explicitCloseLocal) {
      body.closeAt = new Date(explicitCloseLocal).toISOString();
    }

    if (openAtLocal.trim()) {
      body.openAt = new Date(openAtLocal).toISOString();
    }

    if (pickupWindowOverride) {
      body.pickupWindowOverride = pickupWindowOverride;
    }

    const response = await fetch("/api/batches", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });

    const payload = (await response.json().catch(() => ({}))) as ApiErrorBody & {
      batch?: { id: string };
    };

    setSubmitting(false);

    if (!response.ok) {
      const { formError, fieldErrors: nextFieldErrors } =
        parseApiValidationErrors(payload);
      setFieldErrors(nextFieldErrors);
      setSubmitError(formError);
      if (Object.keys(nextFieldErrors).length > 0) {
        focusFirstFormFieldError(
          formRef.current,
          nextFieldErrors,
          [...BATCH_CREATE_FIELD_ORDER],
        );
      }
      return;
    }

    const batchId = payload.batch?.id;
    if (batchId) {
      router.push(`/producer/batches/${batchId}?created=1`);
      router.refresh();
    }
  }

  return (
    <form ref={formRef} className="flex flex-col gap-4" onSubmit={onSubmit}>
      <p className="text-sm text-neutral-700">
        Mode cannot be changed after the batch opens. Cancel and recreate to
        switch between batch and made to order.
      </p>

      <div className="flex flex-col gap-2">
        <label htmlFor="batchProduct" className="text-sm font-semibold">
          Product
        </label>
        <select
          id="batchProduct"
          data-field="productId"
          className="min-h-11 rounded-md border border-neutral-200 bg-white px-3"
          value={productId}
          onChange={(e) => setProductId(e.target.value)}
        >
          {products.map((p) => (
            <option key={p.id} value={p.id}>
              {p.name}
            </option>
          ))}
        </select>
        {fieldErrors.productId ? (
          <p className="text-sm text-red-600">{fieldErrors.productId}</p>
        ) : null}
      </div>

      <fieldset className="flex flex-col gap-2">
        <legend className="text-sm font-semibold">Batch mode</legend>
        <label className="flex min-h-11 items-center gap-2 rounded-md border border-neutral-200 bg-white px-3">
          <input
            type="radio"
            name="batchMode"
            checked={mode === "batch"}
            onChange={() => {
              setMode("batch");
              setClosePattern("24h_before");
            }}
          />
          <span className="text-sm">Batch (fixed quantity)</span>
        </label>
        <label className="flex min-h-11 items-center gap-2 rounded-md border border-neutral-200 bg-white px-3">
          <input
            type="radio"
            name="batchMode"
            checked={mode === "made_to_order"}
            onChange={() => {
              setMode("made_to_order");
              setClosePattern("60d_after_open");
            }}
          />
          <span className="text-sm">Made to order</span>
        </label>
      </fieldset>

      {mode === "batch" ? (
        <TextField
          label="Quantity"
          name="productionQuantity"
          data-field="productionQuantity"
          required
          inputMode="numeric"
          value={productionQuantity}
          onChange={(e) => setProductionQuantity(e.target.value)}
          error={fieldErrors.productionQuantity}
        />
      ) : (
        <>
          <TextField
            label="Lead time (days)"
            name="leadTimeDays"
            data-field="leadTimeDays"
            required
            inputMode="numeric"
            value={leadTimeDays}
            onChange={(e) => setLeadTimeDays(e.target.value)}
            error={fieldErrors.leadTimeDays}
          />
          <p className="text-sm text-neutral-600">
            Members can pick up earliest this many calendar days after they
            order.
          </p>
          <TextField
            label="Max units per pickup day (optional)"
            name="maxUnitsPerPickupDay"
            inputMode="numeric"
            value={maxUnitsPerPickupDay}
            onChange={(e) => setMaxUnitsPerPickupDay(e.target.value)}
            error={fieldErrors.maxUnitsPerPickupDay}
          />
          <TextField
            label="Max pickup days ahead (optional)"
            name="maxPickupDaysAhead"
            inputMode="numeric"
            value={maxPickupDaysAhead}
            onChange={(e) => setMaxPickupDaysAhead(e.target.value)}
            error={fieldErrors.maxPickupDaysAhead}
          />
          <p className="text-sm text-neutral-600">
            Leave blank to use the community default (60 days). Per-order pickup
            slices still use pickup-relative cutoffs when members commit.
          </p>
          {listingCapacityPreview != null ? (
            <p className="text-sm text-neutral-600">
              Estimated schedulable units for this listing window (eligible
              pickup days × daily max):{" "}
              <span className="font-semibold text-neutral-900">
                {listingCapacityPreview}
              </span>
            </p>
          ) : null}
        </>
      )}

      <div className="flex flex-col gap-2">
        <label htmlFor="pickupLocationId" className="text-sm font-semibold">
          Pickup location
        </label>
        <select
          id="pickupLocationId"
          data-field="pickupLocationId"
          className="min-h-11 rounded-md border border-neutral-200 bg-white px-3"
          value={pickupLocationId}
          onChange={(e) => setPickupLocationId(e.target.value)}
        >
          {locations.map((l) => (
            <option key={l.id} value={l.id}>
              {l.label ?? l.city}
            </option>
          ))}
        </select>
      </div>

      {!isMto ? (
        <TextField
          label="Pickup date"
          name="pickupDate"
          data-field="pickupDate"
          type="date"
          required
          value={pickupDate}
          onChange={(e) => setPickupDate(e.target.value)}
          error={fieldErrors.pickupDate}
        />
      ) : null}

      {selectedLocation ? (
        <p className="text-sm text-neutral-600">
          Pickup hours: {selectedLocation.hoursLabel}
        </p>
      ) : null}

      {!isMto ? (
      <>
      <fieldset className="flex flex-col gap-2">
        <legend className="text-sm font-semibold">Pickup window</legend>
        <label className="flex min-h-11 items-center gap-2 rounded-md border border-neutral-200 bg-white px-3">
          <input
            type="radio"
            name="pickupOverride"
            checked={overrideMode === "inherit"}
            onChange={() => setOverrideMode("inherit")}
          />
          <span className="text-sm">Use location hours</span>
        </label>
        <label className="flex min-h-11 items-center gap-2 rounded-md border border-neutral-200 bg-white px-3">
          <input
            type="radio"
            name="pickupOverride"
            checked={overrideMode === "arrange"}
            onChange={() => setOverrideMode("arrange")}
          />
          <span className="text-sm">Arrange directly with buyers</span>
        </label>
        <label className="flex min-h-11 items-center gap-2 rounded-md border border-neutral-200 bg-white px-3">
          <input
            type="radio"
            name="pickupOverride"
            checked={overrideMode === "custom"}
            onChange={() => setOverrideMode("custom")}
          />
          <span className="text-sm">Custom window</span>
        </label>
      </fieldset>

      {overrideMode === "custom" ? (
        <>
          <TextField
            label="Window start"
            name="overrideStart"
            type="datetime-local"
            value={overrideStart}
            onChange={(e) => setOverrideStart(e.target.value)}
          />
          <TextField
            label="Window end"
            name="overrideEnd"
            type="datetime-local"
            value={overrideEnd}
            onChange={(e) => setOverrideEnd(e.target.value)}
          />
        </>
      ) : null}
      </>
      ) : null}

      <div className="flex flex-col gap-2">
        <TextField
          label="Ordering opens"
          name="openAt"
          data-field="openAt"
          type="datetime-local"
          value={openAtLocal}
          onChange={(e) => setOpenAtLocal(e.target.value)}
          error={fieldErrors.openAt}
        />
        <p className="text-sm text-neutral-600">
          Leave blank to open about 1 minute from now.
        </p>
      </div>

      <div className="flex flex-col gap-2">
        <label htmlFor="closePattern" className="text-sm font-semibold">
          {isMto ? "Listing closes" : "Orders close"}
        </label>
        <select
          id="closePattern"
          className="min-h-11 rounded-md border border-neutral-200 bg-white px-3"
          value={closePattern}
          onChange={(e) =>
            setClosePattern(e.target.value as BatchClosePattern | MtoClosePattern)
          }
        >
          {isMto ? (
            <>
              <option value="7d_after_open">7 days after listing opens</option>
              <option value="30d_after_open">30 days after listing opens</option>
              <option value="60d_after_open">60 days after listing opens</option>
              <option value="90d_after_open">90 days after listing opens</option>
              <option value="explicit">Explicit date and time</option>
            </>
          ) : (
            <>
              <option value="24h_before">24 hours before pickup</option>
              <option value="12h_before">12 hours before pickup</option>
              <option value="explicit">Explicit date and time</option>
            </>
          )}
        </select>
        {isMto && listingClosePreview ? (
          <p className="text-sm text-neutral-600">
            Orders stop about {listingClosePreview}.
          </p>
        ) : null}
      </div>

      {closePattern === "explicit" ? (
        <TextField
          label="Close at"
          name="closeAt"
          data-field="closeAt"
          type="datetime-local"
          required
          value={explicitCloseLocal}
          onChange={(e) => setExplicitCloseLocal(e.target.value)}
          error={fieldErrors.closeAt}
        />
      ) : null}

      <div className="rounded-md bg-neutral-50 px-3 py-2 text-sm text-neutral-600 opacity-60">
        Batch notes (announcements) arrive in v1.16.
      </div>

      {submitError ? (
        <p className="text-sm text-red-600" role="alert">
          {submitError}
        </p>
      ) : null}

      <button
        type="submit"
        disabled={submitting || products.length === 0 || locations.length === 0}
        className="min-h-11 rounded-md bg-primary px-4 text-sm font-semibold text-white disabled:opacity-50"
      >
        {submitting ? "Creating…" : "Create batch"}
      </button>

      {!isMto ? (
        <p className="text-center text-sm text-neutral-600">
          <Link href="/producer/batches/new-week" className="font-semibold text-primary">
            Create batches for the week
          </Link>
        </p>
      ) : null}
    </form>
  );
}
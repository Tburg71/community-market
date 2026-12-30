"use client";

import { BatchMode } from "@prisma/client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";

import { validateBatchCreateScheduleClient } from "@/lib/batch/batch-schedule";
import {
  buildMultiBatchPreview,
  multiBatchPreviewRowReactKey,
  type MultiBatchPreviewRowKeyed,
} from "@/lib/batch/multi-batch-preview";
import {
  computeMtoOfferingListingSchedule,
  zonedDateTimeToUtc,
} from "@/lib/batch/batch-schedule";
import { timezoneForUsState } from "@/lib/batch/state-timezone";
import type { MultiBatchFrequency } from "@/lib/batch/multi-batch-dates";
import { closePatternAfterCapacitySharingToggle } from "@/lib/batch/multi-batch-close-pattern";
import type {
  MtoListingClosePattern,
  PickupDerivedClosePattern,
} from "@/lib/batch/types";
import { PICKUP_DAYS_OF_WEEK, type PickupDayOfWeek } from "@/lib/pickup-location/types";
import { TextField } from "@/components/ui/text-field";
import {
  isLegacyFoodProduct,
  type BatchCreateProductMeta,
} from "@/lib/batch/food-fulfillment-producer";
import {
  type ApiErrorBody,
  focusFirstFormFieldError,
  parseApiValidationErrors,
} from "@/lib/validation/api-field-errors";

/** Map API / client validation keys to form focus order (top to bottom). */
const MULTI_BATCH_FIELD_ORDER = [
  "productId",
  "productionQuantity",
  "leadTimeDays",
  "maxUnitsPerPickupDay",
  "maxPickupDaysAhead",
  "fromDate",
  "toDate",
  "pickupLocationId",
  "locationIds",
  "specificDays",
  "openAt",
  "closePattern",
  "closeAt",
] as const;

type ProductOption = BatchCreateProductMeta;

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

type Props = {
  products: ProductOption[];
  locations: LocationOption[];
  initialProductId?: string;
};

const DAY_LABELS: Record<PickupDayOfWeek, string> = {
  monday: "Mon",
  tuesday: "Tue",
  wednesday: "Wed",
  thursday: "Thu",
  friday: "Fri",
  saturday: "Sat",
  sunday: "Sun",
};

function tomorrowYmd(): string {
  const d = new Date();
  d.setDate(d.getDate() + 1);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

function addDaysYmd(base: string, days: number): string {
  const [y, m, d] = base.split("-").map(Number);
  const utc = new Date(Date.UTC(y, m - 1, d + days));
  return `${utc.getUTCFullYear()}-${String(utc.getUTCMonth() + 1).padStart(2, "0")}-${String(utc.getUTCDate()).padStart(2, "0")}`;
}

function formatPreviewPickup(
  row: MultiBatchPreviewRowKeyed,
  timeZone: string,
): string {
  if (!row.pickupStart) return row.pickupDate;
  const start = new Date(row.pickupStart);
  const fmt = new Intl.DateTimeFormat("en-US", {
    timeZone,
    weekday: "short",
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
  return fmt.format(start);
}

export function BatchMultiCreateForm({
  products,
  locations,
  initialProductId,
}: Props) {
  const router = useRouter();
  const formRef = useRef<HTMLFormElement>(null);
  const defaultFrom = tomorrowYmd();

  const [productId, setProductId] = useState(
    initialProductId ?? products[0]?.id ?? "",
  );
  const [capacitySharing, setCapacitySharing] = useState(false);
  const [locationIds, setLocationIds] = useState<string[]>(() =>
    locations.slice(0, 2).map((l) => l.id),
  );
  const [pickupLocationId, setPickupLocationId] = useState(
    locations[0]?.id ?? "",
  );
  const [mode, setMode] = useState<BatchMode>("batch");
  const [productionQuantity, setProductionQuantity] = useState("3");
  const [fromDate, setFromDate] = useState(defaultFrom);
  const [toDate, setToDate] = useState(addDaysYmd(defaultFrom, 6));
  const [frequency, setFrequency] =
    useState<MultiBatchFrequency>("daily");
  const [specificDays, setSpecificDays] = useState<PickupDayOfWeek[]>([
    "monday",
    "wednesday",
    "friday",
  ]);
  const [closePattern, setClosePattern] = useState<
    PickupDerivedClosePattern | MtoListingClosePattern
  >("24h_before");
  const [leadTimeDays, setLeadTimeDays] = useState("3");
  const [maxUnitsPerPickupDay, setMaxUnitsPerPickupDay] = useState("");
  const [maxPickupDaysAhead, setMaxPickupDaysAhead] = useState("");
  const [openAtLocal, setOpenAtLocal] = useState("");
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const selectedLocation = useMemo(
    () => locations.find((l) => l.id === pickupLocationId),
    [locations, pickupLocationId],
  );

  const sharedOpenAt = useMemo(() => {
    if (!openAtLocal.trim()) return null;
    const parsed = new Date(openAtLocal);
    return Number.isNaN(parsed.getTime()) ? null : parsed;
  }, [openAtLocal]);

  const rovingLocations = useMemo(
    () => locations.filter((l) => locationIds.includes(l.id)),
    [locations, locationIds],
  );

  const isMto = mode === "made_to_order";

  const selectedProduct = useMemo(
    () => products.find((p) => p.id === productId),
    [products, productId],
  );

  const mfpFoodBlocksWeek =
    selectedProduct?.grouping === "food" &&
    selectedProduct.foodFulfillmentKind === "made_for_pickup";
  const legacyFoodBanner =
    selectedProduct != null && isLegacyFoodProduct(selectedProduct);

  const preview = useMemo(() => {
    if (!fromDate || !toDate || fromDate > toDate) {
      return {
        preview: [] as MultiBatchPreviewRowKeyed[],
        validCount: 0,
        skippedCount: 0,
      };
    }
    if (isMto && !capacitySharing) {
      if (!selectedLocation) {
        return {
          preview: [] as MultiBatchPreviewRowKeyed[],
          validCount: 0,
          skippedCount: 0,
        };
      }
      try {
        const timeZone = timezoneForUsState(selectedLocation.usState);
        const [fy, fm, fd] = fromDate.split("-").map(Number);
        const [ty, tm, td] = toDate.split("-").map(Number);
        const listing = computeMtoOfferingListingSchedule({
          usState: selectedLocation.usState,
          closePattern: "explicit",
          explicitCloseAt: zonedDateTimeToUtc(ty, tm, td, 23, 59, timeZone),
          openAt:
            sharedOpenAt ?? zonedDateTimeToUtc(fy, fm, fd, 0, 0, timeZone),
          now: new Date(),
        });
        return {
          preview: [
            {
              pickupDate: fromDate,
              dayOfWeek: "monday" as const,
              valid: true,
              warning: null,
              error: null,
              openAt: listing.openAt.toISOString(),
              closeAt: listing.closeAt.toISOString(),
              pickupStart: null,
              pickupEnd: null,
            },
          ],
          validCount: 1,
          skippedCount: 0,
        };
      } catch {
        return {
          preview: [] as MultiBatchPreviewRowKeyed[],
          validCount: 0,
          skippedCount: 0,
        };
      }
    }
    if (capacitySharing) {
      if (rovingLocations.length < 2) {
        return {
          preview: [] as MultiBatchPreviewRowKeyed[],
          validCount: 0,
          skippedCount: 0,
        };
      }
      if (isMto) {
        return {
          preview: rovingLocations.map((loc) => ({
            pickupDate: fromDate,
            dayOfWeek: "monday" as const,
            valid: true,
            warning: null,
            error: null,
            openAt: null,
            closeAt: null,
            pickupStart: null,
            pickupEnd: null,
            pickupLocationId: loc.id,
          })),
          validCount: rovingLocations.length,
          skippedCount: 0,
        };
      }
      let previewRows: MultiBatchPreviewRowKeyed[] = [];
      let validCount = 0;
      let skippedCount = 0;
      for (const loc of rovingLocations) {
        try {
          const built = buildMultiBatchPreview({
            fromDate,
            toDate,
            frequency,
            specificDays:
              frequency === "specific_days" ? specificDays : undefined,
            closePattern: closePattern as PickupDerivedClosePattern,
            pickupHours: loc.pickupHours,
            usState: loc.usState,
            openAt: sharedOpenAt,
          });
          previewRows = previewRows.concat(
            built.preview.map((row) => ({
              ...row,
              pickupLocationId: loc.id,
            })),
          );
          validCount += built.validCount;
          skippedCount += built.skippedCount;
        } catch {
          /* skip location */
        }
      }
      return { preview: previewRows, validCount, skippedCount };
    }
    if (!selectedLocation) {
      return {
        preview: [] as MultiBatchPreviewRowKeyed[],
        validCount: 0,
        skippedCount: 0,
      };
    }
    try {
      return buildMultiBatchPreview({
        fromDate,
        toDate,
        frequency,
        specificDays:
          frequency === "specific_days" ? specificDays : undefined,
        closePattern: closePattern as PickupDerivedClosePattern,
        pickupHours: selectedLocation.pickupHours,
        usState: selectedLocation.usState,
        openAt: sharedOpenAt,
      });
    } catch {
      return {
        preview: [] as MultiBatchPreviewRowKeyed[],
        validCount: 0,
        skippedCount: 0,
      };
    }
  }, [
    capacitySharing,
    isMto,
    rovingLocations,
    selectedLocation,
    fromDate,
    toDate,
    frequency,
    specificDays,
    closePattern,
    sharedOpenAt,
  ]);

  function toggleRovingLocation(id: string) {
    setLocationIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id],
    );
  }

  useEffect(() => {
    setSubmitError(null);
    setFieldErrors({});
  }, [fromDate, toDate, frequency, closePattern, openAtLocal]);

  function toggleDay(day: PickupDayOfWeek) {
    setSpecificDays((prev) =>
      prev.includes(day) ? prev.filter((d) => d !== day) : [...prev, day],
    );
  }

  async function onSubmit(event: React.FormEvent) {
    event.preventDefault();
    setSubmitError(null);
    setFieldErrors({});

    if (openAtLocal.trim()) {
      const openAt = new Date(openAtLocal);
      if (Number.isNaN(openAt.getTime())) {
        setFieldErrors({ openAt: "Enter a valid date and time" });
        return;
      }
      if (!(openAt > new Date())) {
        setFieldErrors({ openAt: "Ordering must open in the future" });
        return;
      }
      const firstValid = preview.preview.find((row) => row.valid && row.closeAt);
      if (firstValid?.closeAt && !(new Date(firstValid.closeAt) > openAt)) {
        setFieldErrors({
          openAt: "Ordering must open before orders close",
        });
        return;
      }
    }

    if (!isMto && selectedLocation && preview.preview.length > 0) {
      const sampleDate =
        preview.preview.find((row) => row.valid)?.pickupDate ??
        preview.preview[0]?.pickupDate;
      if (sampleDate) {
        const clientErrors = validateBatchCreateScheduleClient({
          pickupDate: sampleDate,
          pickupHours: selectedLocation.pickupHours,
          usState: selectedLocation.usState,
          closePattern: closePattern as PickupDerivedClosePattern,
          openAtLocal,
        });
        if (clientErrors.openAt) {
          setFieldErrors({ openAt: clientErrors.openAt });
          return;
        }
      }
    }

    if (isMto) {
      const parsedLead = Number.parseInt(leadTimeDays, 10);
      if (!Number.isFinite(parsedLead) || parsedLead < 0) {
        setFieldErrors({ leadTimeDays: "Enter a valid lead time in days" });
        return;
      }
      if (maxUnitsPerPickupDay.trim() !== "") {
        const cap = Number.parseInt(maxUnitsPerPickupDay, 10);
        if (!Number.isFinite(cap) || cap < 1) {
          setFieldErrors({
            maxUnitsPerPickupDay: "Must be at least 1 when set",
          });
          return;
        }
      }
      if (maxPickupDaysAhead.trim() !== "") {
        const horizon = Number.parseInt(maxPickupDaysAhead, 10);
        if (!Number.isFinite(horizon) || horizon < 1) {
          setFieldErrors({
            maxPickupDaysAhead: "Must be at least 1 when set",
          });
          return;
        }
      }
    } else if (preview.validCount === 0) {
      setSubmitError(
        "No valid batches in this range. Adjust dates, open time, or close-time pattern.",
      );
      return;
    }

    setSubmitting(true);

    const body: Record<string, unknown> = {
      productId,
      mode,
      closePattern,
    };

    if (isMto) {
      body.leadTimeDays = Number.parseInt(leadTimeDays, 10);
      if (maxUnitsPerPickupDay.trim() !== "") {
        body.maxUnitsPerPickupDay = Number.parseInt(maxUnitsPerPickupDay, 10);
      }
      if (maxPickupDaysAhead.trim() !== "") {
        body.maxPickupDaysAhead = Number.parseInt(maxPickupDaysAhead, 10);
      }
      if (!capacitySharing) {
        body.fromDate = fromDate;
        body.toDate = toDate;
      }
    } else {
      body.fromDate = fromDate;
      body.toDate = toDate;
      body.frequency = frequency;
    }

    if (capacitySharing) {
      body.capacitySharing = true;
      body.locationIds = locationIds;
    } else {
      body.pickupLocationId = pickupLocationId;
    }

    if (mode === "batch") {
      body.productionQuantity = Number(productionQuantity);
    }

    if (!isMto && frequency === "specific_days") {
      body.specificDays = specificDays;
    }

    if (openAtLocal.trim()) {
      body.openAt = new Date(openAtLocal).toISOString();
    }

    const response = await fetch("/api/batches/multi", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });

    const payload = (await response.json().catch(() => ({}))) as ApiErrorBody & {
      creationEventId?: string;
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
          [...MULTI_BATCH_FIELD_ORDER],
        );
      }
      return;
    }

    const eventId = payload.creationEventId;
    if (eventId) {
      router.push(`/producer/batches/group/${eventId}?created=${preview.validCount}`);
      router.refresh();
    }
  }

  const timeZone = selectedLocation
    ? timezoneForUsState(selectedLocation.usState)
    : "America/Chicago";

  const mismatchDays = preview.preview.filter((row) => row.warning);

  return (
    <form ref={formRef} className="flex flex-col gap-4" onSubmit={onSubmit}>
      {mfpFoodBlocksWeek ? (
        <div className="rounded-md border border-sky-200 bg-sky-50 px-3 py-3 text-sm text-sky-950">
          <p className="font-semibold">Made-for-pickup listings use the single listing flow</p>
          <p className="mt-1 text-sky-900/90">
            Week-of dated batches are for ready-now inventory. Create a made-for-pickup
            offering instead.
          </p>
          <Link
            href={`/producer/batches/new?productId=${productId}&style=made_for_pickup`}
            className="mt-3 inline-flex min-h-11 items-center font-semibold text-primary"
          >
            Create made-for-pickup listing →
          </Link>
        </div>
      ) : null}

      {legacyFoodBanner ? (
        <p
          className="rounded-md border border-neutral-200 bg-neutral-50 px-3 py-2 text-sm text-neutral-700"
          role="status"
        >
          Legacy food product: quantity applies per batch row. For recurring pickup
          schedules without a fixed pool, consider setting{" "}
          <span className="font-semibold">Made for pickup</span> on the product and
          using a single offering.
        </p>
      ) : null}

      <p className="text-sm text-neutral-700">
        Create up to two weeks of batches with shared settings. Invalid dates are
        skipped automatically.
      </p>

      <div className="flex flex-col gap-2">
        <label htmlFor="multiProduct" className="text-sm font-semibold">
          Product
        </label>
        <select
          id="multiProduct"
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
          <p className="text-sm text-danger" role="alert">
            {fieldErrors.productId}
          </p>
        ) : null}
      </div>

      <fieldset className="flex flex-col gap-2">
        <legend className="text-sm font-semibold">Batch mode</legend>
        <label className="flex min-h-11 items-center gap-2 rounded-md border border-neutral-200 bg-white px-3">
          <input
            type="radio"
            name="multiBatchMode"
            checked={mode === "batch"}
            onChange={() => setMode("batch")}
          />
          <span className="text-sm">Batch (fixed quantity)</span>
        </label>
        <label className="flex min-h-11 items-center gap-2 rounded-md border border-neutral-200 bg-white px-3">
          <input
            type="radio"
            name="multiBatchMode"
            checked={mode === "made_to_order"}
            onChange={() => {
              setMode("made_to_order");
              setClosePattern((prev) =>
                capacitySharing
                  ? closePatternAfterCapacitySharingToggle(
                      true,
                      "made_to_order",
                      prev,
                    )
                  : "24h_before",
              );
            }}
          />
          <span className="text-sm">Made to order</span>
        </label>
      </fieldset>

      <label className="flex min-h-11 items-center gap-2 rounded-md border border-neutral-200 bg-white px-3">
        <input
          type="checkbox"
          checked={capacitySharing}
          onChange={(e) => {
            const checked = e.target.checked;
            setCapacitySharing(checked);
            setClosePattern((prev) =>
              closePatternAfterCapacitySharingToggle(checked, mode, prev),
            );
          }}
          disabled={locations.length < 2}
        />
        <span className="text-sm">
          Multiple locations, shared total quantity (roving pickup)
        </span>
      </label>

      {mode === "batch" ? (
        <TextField
          label={
            capacitySharing ? "Total quantity (shared pool)" : "Quantity per batch"
          }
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
            data-field="maxUnitsPerPickupDay"
            inputMode="numeric"
            value={maxUnitsPerPickupDay}
            onChange={(e) => setMaxUnitsPerPickupDay(e.target.value)}
            error={fieldErrors.maxUnitsPerPickupDay}
          />
          <TextField
            label="Max pickup days ahead (optional)"
            name="maxPickupDaysAhead"
            data-field="maxPickupDaysAhead"
            inputMode="numeric"
            value={maxPickupDaysAhead}
            onChange={(e) => setMaxPickupDaysAhead(e.target.value)}
            error={fieldErrors.maxPickupDaysAhead}
          />
          <p className="text-sm text-neutral-600">
            Leave blank to use the community default (60 days).
          </p>
        </>
      )}

      {!isMto || !capacitySharing ? (
        <div className="grid grid-cols-2 gap-3">
          <TextField
            label={isMto ? "Listing from" : "From"}
            name="fromDate"
            data-field="fromDate"
            type="date"
            required
            value={fromDate}
            onChange={(e) => setFromDate(e.target.value)}
            error={fieldErrors.fromDate}
          />
          <TextField
            label={isMto ? "Listing to" : "To"}
            name="toDate"
            data-field="toDate"
            type="date"
            required
            value={toDate}
            onChange={(e) => setToDate(e.target.value)}
            error={fieldErrors.toDate}
          />
        </div>
      ) : null}

      {!isMto ? (
        <>
          <fieldset className="flex flex-col gap-2">
            <legend className="text-sm font-semibold">Frequency</legend>
            <label className="flex min-h-11 items-center gap-2 rounded-md border border-neutral-200 bg-white px-3">
              <input
                type="radio"
                name="frequency"
                checked={frequency === "daily"}
                onChange={() => setFrequency("daily")}
              />
              <span className="text-sm">Daily</span>
            </label>
            <label className="flex min-h-11 items-center gap-2 rounded-md border border-neutral-200 bg-white px-3">
              <input
                type="radio"
                name="frequency"
                checked={frequency === "weekdays"}
                onChange={() => setFrequency("weekdays")}
              />
              <span className="text-sm">Weekdays (Mon–Fri)</span>
            </label>
            <label className="flex min-h-11 items-center gap-2 rounded-md border border-neutral-200 bg-white px-3">
              <input
                type="radio"
                name="frequency"
                checked={frequency === "specific_days"}
                onChange={() => setFrequency("specific_days")}
              />
              <span className="text-sm">Specific days</span>
            </label>
          </fieldset>

          {frequency === "specific_days" ? (
            <div className="flex flex-wrap gap-2">
              {PICKUP_DAYS_OF_WEEK.map((day) => (
                <button
                  key={day}
                  type="button"
                  className={`min-h-11 min-w-11 rounded-md border px-3 text-sm font-semibold ${
                    specificDays.includes(day)
                      ? "border-primary bg-primary-tint text-primary"
                      : "border-neutral-200 bg-white text-neutral-800"
                  }`}
                  onClick={() => toggleDay(day)}
                >
                  {DAY_LABELS[day]}
                </button>
              ))}
            </div>
          ) : null}
          {fieldErrors.specificDays ? (
            <p className="text-sm text-danger" role="alert">
              {fieldErrors.specificDays}
            </p>
          ) : null}
        </>
      ) : null}

      {capacitySharing ? (
        <fieldset className="flex flex-col gap-2">
          <legend className="text-sm font-semibold">
            Pickup locations ({locationIds.length} selected)
          </legend>
          {locations.map((l) => (
            <label
              key={l.id}
              className="flex min-h-11 items-center gap-2 rounded-md border border-neutral-200 bg-white px-3"
            >
              <input
                type="checkbox"
                checked={locationIds.includes(l.id)}
                onChange={() => toggleRovingLocation(l.id)}
              />
              <span className="text-sm">{l.label ?? l.city}</span>
            </label>
          ))}
          {locationIds.length < 2 ? (
            <p className="text-sm text-amber-800">Select at least two locations.</p>
          ) : null}
          {fieldErrors.locationIds ? (
            <p className="text-sm text-danger" role="alert">
              {fieldErrors.locationIds}
            </p>
          ) : null}
        </fieldset>
      ) : (
        <div className="flex flex-col gap-2">
          <label htmlFor="multiPickupLocation" className="text-sm font-semibold">
            Pickup location
          </label>
          <select
            id="multiPickupLocation"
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
          {selectedLocation ? (
            <p className="text-sm text-neutral-600">
              Pickup hours: {selectedLocation.hoursLabel}
            </p>
          ) : null}
          {fieldErrors.pickupLocationId ? (
            <p className="text-sm text-danger" role="alert">
              {fieldErrors.pickupLocationId}
            </p>
          ) : null}
        </div>
      )}

      {mismatchDays.length > 0 ? (
        <p className="rounded-md bg-amber-50 px-3 py-2 text-sm text-amber-900">
          Some batch dates do not match this location&apos;s pickup hours. Those
          batches will use the nearest configured window.
        </p>
      ) : null}

      <div className="flex flex-col gap-2">
        <TextField
          label="Ordering opens"
          name="multiOpenAt"
          data-field="openAt"
          type="datetime-local"
          value={openAtLocal}
          onChange={(e) => setOpenAtLocal(e.target.value)}
          error={fieldErrors.openAt}
        />
        <p className="text-sm text-neutral-600">
          Leave blank to open each batch about 1 minute from creation. When set,
          the same open time applies to every batch in this group.
        </p>
      </div>

      {isMto && capacitySharing ? (
        <div className="flex flex-col gap-2">
          <label htmlFor="multiClosePattern" className="text-sm font-semibold">
            Listing closes
          </label>
          <select
            id="multiClosePattern"
            data-field="closePattern"
            className="min-h-11 rounded-md border border-neutral-200 bg-white px-3"
            value={closePattern}
            onChange={(e) =>
              setClosePattern(e.target.value as MtoListingClosePattern)
            }
          >
            <option value="7d_after_open">7 days after listing opens</option>
            <option value="30d_after_open">30 days after listing opens</option>
            <option value="60d_after_open">60 days after listing opens</option>
            <option value="90d_after_open">90 days after listing opens</option>
          </select>
          {fieldErrors.closePattern ? (
            <p className="text-sm text-danger" role="alert">
              {fieldErrors.closePattern}
            </p>
          ) : null}
        </div>
      ) : !isMto ? (
        <div className="flex flex-col gap-2">
          <label htmlFor="multiClosePattern" className="text-sm font-semibold">
            Orders close
          </label>
          <select
            id="multiClosePattern"
            data-field="closePattern"
            className="min-h-11 rounded-md border border-neutral-200 bg-white px-3"
            value={closePattern}
            onChange={(e) =>
              setClosePattern(e.target.value as PickupDerivedClosePattern)
            }
          >
            <option value="24h_before">24 hours before pickup</option>
            <option value="12h_before">12 hours before pickup</option>
          </select>
          {fieldErrors.closePattern ? (
            <p className="text-sm text-danger" role="alert">
              {fieldErrors.closePattern}
            </p>
          ) : null}
        </div>
      ) : (
        <p className="text-sm text-neutral-600">
          Listing closes at the end of the &quot;Listing to&quot; date in your
          pickup location&apos;s timezone.
        </p>
      )}

      <section className="flex flex-col gap-2 rounded-md border border-neutral-200 bg-white p-3">
        <h2 className="text-sm font-semibold text-neutral-900">
          Preview
          {capacitySharing && mode === "batch" ? (
            <span className="font-normal text-neutral-600">
              {" "}
              · {productionQuantity || "?"} units total across pickups
            </span>
          ) : null}{" "}
          ({preview.validCount} valid
          {preview.skippedCount > 0
            ? `, ${preview.skippedCount} skipped`
            : ""}
          )
        </h2>
        {preview.preview.length === 0 ? (
          <p className="text-sm text-neutral-600">
            {isMto
              ? "Choose listing dates to preview."
              : "Choose dates to preview batches."}
          </p>
        ) : (
          <ul className="flex max-h-64 flex-col gap-2 overflow-y-auto">
            {preview.preview.map((row) => (
              <li
                key={multiBatchPreviewRowReactKey(row)}
                className={`rounded-md px-2 py-2 text-sm ${
                  row.valid
                    ? "bg-neutral-50 text-neutral-800"
                    : "bg-red-50 text-red-800"
                }`}
              >
                <p className="font-medium">
                  {isMto
                    ? capacitySharing
                      ? `Made-to-order offering · ${
                          locations.find(
                            (l) =>
                              l.id ===
                              (row as MultiBatchPreviewRowKeyed).pickupLocationId,
                          )?.label ??
                          locations.find(
                            (l) =>
                              l.id ===
                              (row as MultiBatchPreviewRowKeyed).pickupLocationId,
                          )?.city ??
                          "Location"
                        }`
                      : "Made-to-order offering"
                    : formatPreviewPickup(row, timeZone)}
                </p>
                {row.valid && row.openAt ? (
                  <p className="text-neutral-600">
                    Opens{" "}
                    {new Intl.DateTimeFormat("en-US", {
                      month: "short",
                      day: "numeric",
                      hour: "numeric",
                      minute: "2-digit",
                      timeZone,
                    }).format(new Date(row.openAt))}
                  </p>
                ) : null}
                {row.valid && row.closeAt ? (
                  <p className="text-neutral-600">
                    Closes{" "}
                    {new Intl.DateTimeFormat("en-US", {
                      month: "short",
                      day: "numeric",
                      hour: "numeric",
                      minute: "2-digit",
                      timeZone,
                    }).format(new Date(row.closeAt))}
                  </p>
                ) : null}
                {row.warning ? (
                  <p className="text-amber-800">{row.warning}</p>
                ) : null}
                {row.error ? <p>{row.error}</p> : null}
              </li>
            ))}
          </ul>
        )}
      </section>

      {submitError ? (
        <p className="text-sm text-red-600" role="alert">
          {submitError}
        </p>
      ) : null}

      <button
        type="submit"
        disabled={
          submitting ||
          mfpFoodBlocksWeek ||
          preview.validCount === 0 ||
          products.length === 0 ||
          locations.length === 0 ||
          (capacitySharing && locationIds.length < 2)
        }
        className="min-h-11 rounded-md bg-primary px-4 text-sm font-semibold text-white disabled:opacity-50"
      >
        {submitting
          ? "Creating…"
          : isMto
            ? capacitySharing
              ? `Create ${preview.validCount} offering${preview.validCount === 1 ? "" : "s"}`
              : "Create offering"
            : `Create ${preview.validCount} batch${preview.validCount === 1 ? "" : "es"}`}
      </button>

      <p className="text-center text-sm text-neutral-600">
        <Link href="/producer/batches/new" className="font-semibold text-primary">
          Create a single batch instead
        </Link>
      </p>
    </form>
  );
}
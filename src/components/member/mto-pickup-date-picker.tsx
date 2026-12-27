"use client";

import { AlertCircle } from "lucide-react";
import { useCallback, useEffect, useMemo, useState } from "react";

import { addCalendarDaysYmd } from "@/lib/batch/multi-batch-dates";
import {
  MTO_DISABLED_BEFORE_EARLIEST,
  MTO_DISABLED_BEYOND_HORIZON,
  MTO_DISABLED_DAY_CAP_FULL,
  MTO_DISABLED_NOT_PICKUP_DAY,
  MTO_DISABLED_OFFERING_STOCK,
  resolveMtoPickupDateAfterEligibleReload,
} from "@/lib/batch/mto-eligible-pickup-dates";

type EligiblePayload = {
  defaultDate: string | null;
  eligibleDates: Array<{ date: string; remainingUnits: number | null }>;
  disabledReasons: Record<string, string>;
  earliestDate: string;
  horizonEndDate: string;
};

function formatPickupDateLabel(dateStr: string): string {
  const d = new Date(`${dateStr}T12:00:00.000Z`);
  return new Intl.DateTimeFormat("en-US", {
    weekday: "short",
    month: "short",
    day: "numeric",
  }).format(d);
}

function disabledDayAriaLabel(dateStr: string, reason: string | undefined): string {
  const label = formatPickupDateLabel(dateStr);
  switch (reason) {
    case MTO_DISABLED_DAY_CAP_FULL:
      return `${label} — full`;
    case MTO_DISABLED_NOT_PICKUP_DAY:
      return `${label} — not a pickup day`;
    case MTO_DISABLED_BEFORE_EARLIEST:
      return `${label} — too soon`;
    case MTO_DISABLED_BEYOND_HORIZON:
      return `${label} — too far out`;
    case MTO_DISABLED_OFFERING_STOCK:
      return `${label} — not enough stock`;
    default:
      return `${label} — unavailable`;
  }
}

export function MtoPickupDatePicker({
  offeringBatchId,
  quantity,
  selectedDate,
  onSelectedDateChange,
  excludeOrderId,
}: {
  offeringBatchId: string;
  quantity: number;
  selectedDate: string | null;
  onSelectedDateChange: (date: string | null) => void;
  /** Order edit: omit this order's current day-cap hold from eligible-date counts. */
  excludeOrderId?: string;
}) {
  const [data, setData] = useState<EligiblePayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [expanded, setExpanded] = useState(false);
  const [capacityBumpWarning, setCapacityBumpWarning] = useState<string | null>(
    null,
  );

  const load = useCallback(async () => {
    const params = new URLSearchParams({
      offeringBatchId,
      quantity: String(quantity),
    });
    if (excludeOrderId) {
      params.set("excludeOrderId", excludeOrderId);
    }
    const res = await fetch(
      `/api/mto/eligible-pickup-dates?${params.toString()}`,
    );
    if (!res.ok) {
      const payload = (await res.json().catch(() => ({}))) as { error?: string };
      throw new Error(payload.error ?? "Could not load pickup dates");
    }
    return (await res.json()) as EligiblePayload;
  }, [excludeOrderId, offeringBatchId, quantity]);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError(null);
    (async () => {
      try {
        const payload = await load();
        if (cancelled) return;
        setData(payload);
        const { date: nextDate, bumpedFromPrevious } =
          resolveMtoPickupDateAfterEligibleReload({
            eligibleDates: payload.eligibleDates,
            defaultDate: payload.defaultDate,
            previousSelection: selectedDate,
          });
        if (bumpedFromPrevious && selectedDate && nextDate) {
          setCapacityBumpWarning(
            `Pickup date changed to ${formatPickupDateLabel(nextDate)} because ${formatPickupDateLabel(selectedDate)} doesn't have enough capacity for this quantity.`,
          );
        } else {
          setCapacityBumpWarning(null);
        }
        onSelectedDateChange(nextDate);
        setLoading(false);
      } catch (err) {
        if (!cancelled) {
          setError(
            err instanceof Error ? err.message : "Could not load pickup dates",
          );
          onSelectedDateChange(null);
          setLoading(false);
        }
      }
    })();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- preserve selection across quantity refetch; read selectedDate at refetch time only
  }, [load, quantity]);

  const dayRows = useMemo(() => {
    if (!data) return [];
    const rows: Array<{ date: string; eligible: boolean; reason?: string }> =
      [];
    let cursor = data.earliestDate;
    while (cursor <= data.horizonEndDate) {
      const reason = data.disabledReasons[cursor];
      const eligible = data.eligibleDates.some((e) => e.date === cursor);
      rows.push({ date: cursor, eligible, reason });
      cursor = addCalendarDaysYmd(cursor, 1);
    }
    return rows;
  }, [data]);

  if (loading) {
    return (
      <p className="text-sm text-neutral-700" role="status">
        Loading pickup dates…
      </p>
    );
  }

  if (error) {
    return <p className="text-sm text-danger">{error}</p>;
  }

  if (!data || data.eligibleDates.length === 0) {
    return (
      <p className="text-sm text-neutral-700">
        No pickup dates available right now. Try a smaller quantity or check back
        later.
      </p>
    );
  }

  const selectedLabel = selectedDate
    ? formatPickupDateLabel(selectedDate)
    : "Choose a date";

  return (
    <section className="flex flex-col gap-2">
      <h2 className="text-xs font-bold tracking-wide text-neutral-500">
        PICKUP DATE
      </h2>
      {capacityBumpWarning ? (
        <p
          className="flex items-start gap-2 rounded-md bg-secondary/15 px-3 py-2 text-sm text-secondary"
          role="alert"
        >
          <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden />
          <span>{capacityBumpWarning}</span>
        </p>
      ) : null}
      <p className="text-sm font-semibold text-neutral-900">{selectedLabel}</p>
      <button
        type="button"
        className="min-h-11 text-left text-sm font-semibold text-primary"
        onClick={() => setExpanded((v) => !v)}
        aria-expanded={expanded}
      >
        {expanded ? "Hide dates" : "Choose a later date"}
      </button>
      {expanded ? (
        <ul className="mt-1 flex max-h-64 flex-col gap-1 overflow-y-auto rounded-md border border-neutral-200 bg-white p-2">
          {dayRows.map((row) => {
            const isSelected = row.date === selectedDate;
            const disabled = !row.eligible;
            return (
              <li key={row.date}>
                <button
                  type="button"
                  disabled={disabled}
                  aria-disabled={disabled}
                  aria-label={
                    disabled
                      ? disabledDayAriaLabel(row.date, row.reason)
                      : formatPickupDateLabel(row.date)
                  }
                  aria-pressed={isSelected}
                  onClick={() => {
                    if (!row.eligible) return;
                    setCapacityBumpWarning(null);
                    onSelectedDateChange(row.date);
                    setExpanded(false);
                  }}
                  className={`flex min-h-11 w-full items-center justify-between rounded-md px-3 text-sm ${
                    disabled
                      ? "cursor-not-allowed text-neutral-400"
                      : isSelected
                        ? "bg-primary/10 font-semibold text-primary"
                        : "font-medium text-neutral-900 hover:bg-neutral-50"
                  }`}
                >
                  <span>{formatPickupDateLabel(row.date)}</span>
                  {disabled && row.reason === MTO_DISABLED_DAY_CAP_FULL ? (
                    <span className="text-xs">Full</span>
                  ) : null}
                </button>
              </li>
            );
          })}
        </ul>
      ) : null}
    </section>
  );
}
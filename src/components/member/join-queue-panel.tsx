"use client";

import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";

import type { ProductDetailBatch } from "@/lib/member/product-detail-service";
import { pickupCalendarDateFromInstant } from "@/lib/queue/pickup-date";

type JoinQueuePanelProps = {
  productId: string;
  productName: string;
  batches: ProductDetailBatch[];
  memberQueueEntry: { id: string; position: number } | null;
  canJoinQueue: boolean;
  usState: string;
};

function batchPickupYmd(
  batch: ProductDetailBatch,
  usState: string,
): string | null {
  if (!batch.pickupStart) return null;
  return pickupCalendarDateFromInstant(new Date(batch.pickupStart), usState);
}

export function JoinQueuePanel({
  productId,
  productName,
  batches,
  memberQueueEntry,
  canJoinQueue,
  usState,
}: JoinQueuePanelProps) {
  const router = useRouter();
  const [quantity, setQuantity] = useState(1);
  const [targetMode, setTargetMode] = useState<"next" | "date">("next");
  const [targetDate, setTargetDate] = useState<string>("");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const dateOptions = useMemo(() => {
    const seen = new Set<string>();
    const options: Array<{ value: string; label: string }> = [];
    for (const batch of batches) {
      const ymd = batchPickupYmd(batch, usState);
      if (!ymd || seen.has(ymd)) continue;
      seen.add(ymd);
      options.push({ value: ymd, label: batch.pickupLabel });
    }
    return options;
  }, [batches, usState]);

  if (memberQueueEntry) {
    return (
      <div className="rounded-md border border-primary bg-primary-tint p-3 text-sm text-neutral-800">
        <p>
          You&apos;re #{memberQueueEntry.position} in line for {productName}.
        </p>
        <button
          type="button"
          className="mt-2 min-h-11 font-semibold text-primary"
          onClick={() => router.push(`/queue/${memberQueueEntry.id}`)}
        >
          View queue entry
        </button>
      </div>
    );
  }

  if (!canJoinQueue) {
    return null;
  }

  async function submit() {
    setPending(true);
    setError(null);
    const body: {
      productId: string;
      quantity: number;
      targetDate?: string;
    } = {
      productId,
      quantity,
    };
    if (targetMode === "date" && targetDate) {
      body.targetDate = targetDate;
    }

    const res = await fetch("/api/queue", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    const json: { error?: string; entry?: { id: string } } = await res
      .json()
      .catch(() => ({}));

    if (!res.ok) {
      setError(json.error ?? "Could not join queue");
      setPending(false);
      return;
    }

    if (json.entry?.id) {
      router.push(`/queue/${json.entry.id}`);
      router.refresh();
    }
    setPending(false);
  }

  return (
    <div className="mt-2 space-y-3 rounded-md border border-neutral-200 bg-neutral-50 p-3 text-sm">
      <p className="font-semibold text-neutral-900">Join queue</p>
      <p className="text-neutral-700">
        We&apos;ll promote you when a matching batch opens with enough stock.
      </p>

      <label className="flex flex-col gap-1">
        <span className="text-xs font-bold tracking-wide text-neutral-500">
          QUANTITY
        </span>
        <QuantityStepper
          value={quantity}
          onChange={setQuantity}
          disabled={pending}
        />
      </label>

      <fieldset className="space-y-2">
        <legend className="text-xs font-bold tracking-wide text-neutral-500">
          TARGET
        </legend>
        <label className="flex min-h-11 items-center gap-2">
          <input
            type="radio"
            name="queue-target"
            checked={targetMode === "next"}
            onChange={() => setTargetMode("next")}
            disabled={pending}
          />
          Next available
        </label>
        {dateOptions.length > 0 ? (
          <label className="flex min-h-11 items-center gap-2">
            <input
              type="radio"
              name="queue-target"
              checked={targetMode === "date"}
              onChange={() => {
                setTargetMode("date");
                if (!targetDate && dateOptions[0]) {
                  setTargetDate(dateOptions[0].value);
                }
              }}
              disabled={pending}
            />
            Specific pickup date
          </label>
        ) : null}
        {targetMode === "date" && dateOptions.length > 0 ? (
          <select
            className="min-h-11 w-full rounded-md border border-neutral-300 bg-white px-3"
            value={targetDate || dateOptions[0]?.value}
            onChange={(e) => setTargetDate(e.target.value)}
            disabled={pending}
          >
            {dateOptions.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
        ) : null}
      </fieldset>

      {error ? <p className="text-sm text-red-700">{error}</p> : null}

      <button
        type="button"
        disabled={pending}
        onClick={() => void submit()}
        className="flex h-12 w-full items-center justify-center rounded-md bg-primary text-sm font-semibold text-white disabled:opacity-50"
      >
        {pending ? "Joining…" : "Join queue"}
      </button>
    </div>
  );
}

function QuantityStepper({
  value,
  onChange,
  disabled,
}: {
  value: number;
  onChange: (n: number) => void;
  disabled?: boolean;
}) {
  return (
    <div className="flex items-center gap-3">
      <button
        type="button"
        aria-label="Decrease quantity"
        disabled={disabled || value <= 1}
        className="flex h-11 w-11 items-center justify-center rounded-md border border-neutral-300 bg-white disabled:opacity-40"
        onClick={() => onChange(Math.max(1, value - 1))}
      >
        −
      </button>
      <span className="min-w-[2ch] text-center font-semibold">{value}</span>
      <button
        type="button"
        aria-label="Increase quantity"
        disabled={disabled || value >= 999}
        className="flex h-11 w-11 items-center justify-center rounded-md border border-neutral-300 bg-white disabled:opacity-40"
        onClick={() => onChange(Math.min(999, value + 1))}
      >
        +
      </button>
    </div>
  );
}
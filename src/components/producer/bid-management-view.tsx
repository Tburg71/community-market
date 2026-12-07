"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";

import type { SerializedProducerAuction } from "@/lib/auction/serialize";
import { TextField } from "@/components/ui/text-field";
import { formatProducerBatchWhen } from "@/lib/batch/producer-datetime-format";

type Props = {
  batchId: string;
  productName: string;
  batchWhenLabel: string;
  availableQuantity: number | null;
  batchCloseAtIso: string;
  usState: string;
  auction: SerializedProducerAuction | null;
  canCreate: boolean;
};

function toDatetimeLocalValue(iso: string): string {
  const date = new Date(iso);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

function formatBidTime(iso: string, usState: string): string {
  return formatProducerBatchWhen(new Date(iso), usState);
}

export function BidManagementView({
  batchId,
  productName,
  batchWhenLabel,
  availableQuantity,
  batchCloseAtIso,
  usState,
  auction,
  canCreate,
}: Props) {
  const router = useRouter();
  const [quantity, setQuantity] = useState("1");
  const [reserveDollars, setReserveDollars] = useState("");
  const [endsLocal, setEndsLocal] = useState(() => {
    const close = new Date(batchCloseAtIso);
    const suggested = new Date(close.getTime() - 26 * 3_600_000);
    return toDatetimeLocalValue(suggested.toISOString());
  });
  const [confirmHours, setConfirmHours] = useState("24");
  const [cancelReason, setCancelReason] = useState("");
  const [cancelOpen, setCancelOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  const maxQty = availableQuantity ?? 0;

  const statusLabel = useMemo(() => {
    if (!auction) return null;
    if (auction.status === "open") return "Live";
    if (auction.status === "cancelled") return "Cancelled";
    if (auction.status === "closed") {
      if (!auction.currentHighCents) return "Closed · No winner";
      return "Closed";
    }
    return auction.status;
  }, [auction]);

  async function createBid(event: React.FormEvent) {
    event.preventDefault();
    setSubmitting(true);
    setError(null);
    setMessage(null);

    const qty = Number.parseInt(quantity, 10);
    const reserveCents =
      reserveDollars.trim() === ""
        ? null
        : Math.round(Number.parseFloat(reserveDollars) * 100);

    if (reserveCents != null && (Number.isNaN(reserveCents) || reserveCents < 0)) {
      setSubmitting(false);
      setError("Reserve must be zero or greater.");
      return;
    }

    const response = await fetch("/api/auctions", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        batchId,
        quantity: qty,
        reserveCents,
        endsAt: new Date(endsLocal).toISOString(),
        confirmWindowHours: Number.parseInt(confirmHours, 10),
      }),
    });
    const payload = (await response.json().catch(() => ({}))) as {
      error?: string;
    };

    setSubmitting(false);
    if (!response.ok) {
      setError(payload.error ?? "Could not create bid");
      return;
    }

    setMessage("Bid created. Stock is reserved.");
    router.refresh();
  }

  async function cancelBid() {
    if (!auction || cancelReason.trim().length === 0) {
      setError("Enter a cancellation reason.");
      return;
    }

    setSubmitting(true);
    setError(null);
    const response = await fetch(`/api/auctions/${auction.id}`, {
      method: "DELETE",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ reason: cancelReason.trim() }),
    });
    const payload = (await response.json().catch(() => ({}))) as {
      error?: string;
    };
    setSubmitting(false);
    setCancelOpen(false);

    if (!response.ok) {
      setError(payload.error ?? "Could not cancel bid");
      return;
    }

    setMessage("Bid cancelled. Stock released.");
    setCancelReason("");
    router.refresh();
  }

  const showManage =
    auction != null && (auction.status === "open" || !canCreate);

  if (!showManage && canCreate) {
    return (
      <main className="flex flex-1 flex-col gap-4 p-4 pb-24">
        <Link
          href={`/producer/batches/${batchId}`}
          className="text-sm font-semibold text-primary"
        >
          ← Batch
        </Link>
        <div>
          <h1 className="text-lg font-semibold text-neutral-900">Create bid</h1>
          <p className="mt-1 text-sm text-neutral-600">
            {productName} · {batchWhenLabel}
          </p>
        </div>

        {message ? (
          <p className="rounded-md bg-primary-tint px-3 py-2 text-sm text-primary" role="status">
            {message}
          </p>
        ) : null}
        {error ? (
          <p className="rounded-md bg-danger/10 px-3 py-2 text-sm text-danger" role="alert">
            {error}
          </p>
        ) : null}

        <form className="flex flex-col gap-4" onSubmit={(e) => void createBid(e)}>
          <section className="flex flex-col gap-2 rounded-md border border-neutral-200 bg-white p-4">
            <h2 className="text-xs font-semibold uppercase tracking-wide text-neutral-500">
              Bid quantity
            </h2>
            <TextField
              label="Units in this lot"
              type="number"
              min={1}
              max={maxQty > 0 ? maxQty : undefined}
              required
              value={quantity}
              onChange={(e) => setQuantity(e.target.value)}
            />
            <p className="text-sm text-neutral-600">
              Reserves this stock from the batch. Up to {maxQty} available.
            </p>
          </section>

          <section className="flex flex-col gap-2 rounded-md border border-neutral-200 bg-white p-4">
            <h2 className="text-xs font-semibold uppercase tracking-wide text-neutral-500">
              Reserve price
            </h2>
            <TextField
              label="Reserve ($)"
              type="number"
              min={0}
              step="0.01"
              value={reserveDollars}
              onChange={(e) => setReserveDollars(e.target.value)}
            />
            <p className="text-sm text-neutral-600">
              Optional. Bids below this will not win.
            </p>
          </section>

          <section className="flex flex-col gap-2 rounded-md border border-neutral-200 bg-white p-4">
            <h2 className="text-xs font-semibold uppercase tracking-wide text-neutral-500">
              Bid ends
            </h2>
            <TextField
              label="End date and time"
              type="datetime-local"
              required
              value={endsLocal}
              onChange={(e) => setEndsLocal(e.target.value)}
            />
          </section>

          <section className="flex flex-col gap-2 rounded-md border border-neutral-200 bg-white p-4">
            <h2 className="text-xs font-semibold uppercase tracking-wide text-neutral-500">
              Winner confirmation window
            </h2>
            <TextField
              label="Hours"
              type="number"
              min={1}
              max={24}
              required
              value={confirmHours}
              onChange={(e) => setConfirmHours(e.target.value)}
            />
            <p className="text-sm text-neutral-600">
              Winner has this long to confirm or it goes to the next bidder (1–24
              hours).
            </p>
          </section>

          <button
            type="submit"
            disabled={submitting || maxQty < 1}
            className="min-h-11 rounded-md bg-primary px-4 py-2 text-sm font-semibold text-white disabled:opacity-60"
          >
            {submitting ? "Creating…" : "Create bid"}
          </button>
        </form>
      </main>
    );
  }

  if (!auction) {
    return (
      <main className="flex flex-1 flex-col gap-4 p-4 pb-24">
        <p className="text-sm text-neutral-600">
          Bids are not available for this batch.
        </p>
        <Link
          href={`/producer/batches/${batchId}`}
          className="text-sm font-semibold text-primary"
        >
          ← Back to batch
        </Link>
      </main>
    );
  }

  const showCancel =
    auction.status === "open" && new Date(auction.endsAt).getTime() > Date.now();

  return (
    <main className="flex flex-1 flex-col gap-4 p-4 pb-24">
      <Link
        href={`/producer/batches/${batchId}`}
        className="text-sm font-semibold text-primary"
      >
        ← Batch
      </Link>

      <div>
        <p className="text-sm text-neutral-600">Bid · {productName}</p>
        <h1 className="text-lg font-semibold text-neutral-900">{statusLabel}</h1>
        {auction.status === "open" ? (
          <p className="mt-1 text-sm text-neutral-600">
            Ends {formatBidTime(auction.endsAt, usState)}
          </p>
        ) : null}
      </div>

      {message ? (
        <p className="rounded-md bg-primary-tint px-3 py-2 text-sm text-primary" role="status">
          {message}
        </p>
      ) : null}
      {error ? (
        <p className="rounded-md bg-danger/10 px-3 py-2 text-sm text-danger" role="alert">
          {error}
        </p>
      ) : null}

      <section className="flex flex-col gap-2 rounded-md border border-neutral-200 bg-white p-4 text-sm">
        <h2 className="text-xs font-semibold uppercase tracking-wide text-neutral-500">Lot</h2>
        <p>
          {auction.quantity} units · {batchWhenLabel}
        </p>
        <p>
          Reserve:{" "}
          {auction.reserveLabel ?? "No reserve"}
        </p>
      </section>

      <section className="flex flex-col gap-2 rounded-md border border-neutral-200 bg-white p-4 text-sm">
        <h2 className="text-xs font-semibold uppercase tracking-wide text-neutral-500">Bids</h2>
        {auction.bids.length === 0 ? (
          <p className="text-neutral-600">No bids yet.</p>
        ) : (
          <ul className="flex flex-col gap-2">
            {auction.bids.map((row) => (
              <li
                key={row.id}
                className="flex items-start justify-between gap-3 rounded-md bg-neutral-50 px-3 py-2"
              >
                <span className="min-w-0 flex-1">
                  <span className="font-medium text-neutral-900">
                    #{row.rank} · {row.amountLabel}
                  </span>
                  <span className="mt-0.5 block text-neutral-600">
                    <Link
                      href={`/members/${row.memberId}`}
                      className="font-semibold text-primary hover:underline"
                    >
                      {row.displayName}
                    </Link>
                  </span>
                </span>
                <span className="shrink-0 text-neutral-600">
                  {formatBidTime(row.placedAt, usState)}
                </span>
              </li>
            ))}
          </ul>
        )}
        {auction.currentHighLabel ? (
          <p className="font-semibold text-neutral-900">
            Current high: {auction.currentHighLabel}
          </p>
        ) : null}
        {auction.reserveMet != null ? (
          <p className="text-neutral-600">
            Reserve met: {auction.reserveMet ? "✓" : "—"}
          </p>
        ) : null}
      </section>

      {showCancel ? (
        <button
          type="button"
          className="min-h-11 rounded-md border border-danger px-4 py-2 text-sm font-semibold text-danger"
          disabled={submitting}
          onClick={() => setCancelOpen(true)}
        >
          Cancel bid
        </button>
      ) : null}

      {cancelOpen ? (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/40 p-4 sm:items-center">
          <div className="w-full max-w-sm rounded-lg bg-white p-4 shadow-lg">
            <h3 className="text-base font-semibold text-neutral-900">Cancel bid?</h3>
            <p className="mt-2 text-sm text-neutral-600">
              Bidders will be notified. Reserved stock returns to the batch.
            </p>
            <div className="mt-4">
              <TextField
                label="Reason"
                value={cancelReason}
                onChange={(e) => setCancelReason(e.target.value)}
                required
              />
            </div>
            <div className="mt-4 flex flex-col gap-2">
              <button
                type="button"
                className="min-h-11 rounded-md bg-danger text-sm font-semibold text-white disabled:opacity-60"
                disabled={submitting}
                onClick={() => void cancelBid()}
              >
                {submitting ? "Cancelling…" : "Cancel bid"}
              </button>
              <button
                type="button"
                className="min-h-11 rounded-md border border-neutral-200 text-sm font-semibold"
                disabled={submitting}
                onClick={() => setCancelOpen(false)}
              >
                Keep bid
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </main>
  );
}
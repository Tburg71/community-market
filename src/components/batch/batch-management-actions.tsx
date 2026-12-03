"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

type Props = {
  batchId: string;
  status: string;
  orderCount: number;
};

const MARK_READY_STATUSES = new Set(["open", "closed"]);

export function BatchManagementActions({
  batchId,
  status,
  orderCount,
}: Props) {
  const router = useRouter();
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  const canMarkReady = MARK_READY_STATUSES.has(status);
  const isReady = status === "ready";

  async function markReady() {
    const confirmed = window.confirm(
      "Mark this batch ready? Members with orders will be notified.",
    );
    if (!confirmed) return;

    setSubmitting(true);
    setError(null);
    setMessage(null);

    const response = await fetch(`/api/batches/${batchId}/mark-ready`, {
      method: "POST",
    });
    const payload = (await response.json().catch(() => ({}))) as {
      error?: string;
      alreadyReady?: boolean;
      ordersUpdated?: number;
    };

    setSubmitting(false);

    if (!response.ok) {
      setError(payload.error ?? "Could not mark batch ready");
      return;
    }

    if (payload.alreadyReady) {
      setMessage("Batch is already marked ready.");
    } else {
      const count = payload.ordersUpdated ?? 0;
      setMessage(
        count > 0
          ? `Batch marked ready. ${count} order${count === 1 ? "" : "s"} updated.`
          : "Batch marked ready.",
      );
    }
    router.refresh();
  }

  return (
    <section className="flex flex-col gap-3">
      <h2 className="text-sm font-semibold text-neutral-900">Orders</h2>
      <p className="text-sm text-neutral-600">
        {orderCount === 0
          ? "No orders on this batch yet."
          : `${orderCount} order${orderCount === 1 ? "" : "s"} on this batch.`}
      </p>

      {message ? (
        <p
          className="rounded-md bg-primary-tint px-3 py-2 text-sm text-primary"
          role="status"
        >
          {message}
        </p>
      ) : null}
      {error ? (
        <p className="rounded-md bg-danger/10 px-3 py-2 text-sm text-danger" role="alert">
          {error}
        </p>
      ) : null}

      {canMarkReady ? (
        <button
          type="button"
          className="min-h-11 rounded-md bg-primary px-4 py-2 text-sm font-semibold text-white disabled:opacity-60"
          disabled={submitting}
          onClick={markReady}
        >
          {submitting ? "Working…" : "Mark ready"}
        </button>
      ) : null}

      {isReady ? (
        <p className="text-sm text-neutral-600">
          Mark picked up and other batch controls ship in a later task.
        </p>
      ) : null}

      {!canMarkReady && !isReady ? (
        <p className="text-sm text-neutral-500">
          Pause, close early, and cancel arrive in T3.4.
        </p>
      ) : null}
    </section>
  );
}
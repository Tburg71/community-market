"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

type Props = {
  creationEventId: string;
};

export function BatchGroupActions({ creationEventId }: Props) {
  const router = useRouter();
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  async function cancelAll() {
    const confirmed = window.confirm(
      "Cancel all batches in this group? Orders on those batches will need full cancellation handling in a later release.",
    );
    if (!confirmed) return;

    setSubmitting(true);
    setError(null);
    setMessage(null);

    const response = await fetch(
      `/api/batches/group/${creationEventId}/cancel`,
      { method: "POST" },
    );
    const payload = (await response.json().catch(() => ({}))) as {
      error?: string;
      cancelledCount?: number;
      skippedCount?: number;
    };

    setSubmitting(false);

    if (!response.ok) {
      setError(payload.error ?? "Could not cancel batches");
      return;
    }

    const cancelled = payload.cancelledCount ?? 0;
    const skipped = payload.skippedCount ?? 0;
    setMessage(
      cancelled > 0
        ? `${cancelled} batch${cancelled === 1 ? "" : "es"} cancelled${skipped > 0 ? ` (${skipped} unchanged)` : ""}.`
        : "No batches were eligible to cancel.",
    );
    router.refresh();
  }

  return (
    <div className="flex flex-col gap-2">
      {message ? (
        <p className="rounded-md bg-primary-tint px-3 py-2 text-sm text-primary" role="status">
          {message}
        </p>
      ) : null}
      {error ? (
        <p className="text-sm text-red-600" role="alert">
          {error}
        </p>
      ) : null}
      <button
        type="button"
        onClick={cancelAll}
        disabled={submitting}
        className="min-h-11 rounded-md border border-red-600 px-4 text-sm font-semibold text-red-700 disabled:opacity-50"
      >
        {submitting ? "Cancelling…" : "Cancel all batches"}
      </button>
      <p className="text-xs text-neutral-500">
        Full order, queue, and bid cascade notifications ship in T3.4.
      </p>
    </div>
  );
}
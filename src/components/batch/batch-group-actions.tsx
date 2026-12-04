"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

import { ConfirmationDialog } from "@/components/ui/confirmation-dialog";

type Props = {
  creationEventId: string;
  cancellableBatchCount: number;
  activeOrderCount: number;
  totalBatchCount: number;
};

export function BatchGroupActions({
  creationEventId,
  cancellableBatchCount,
  activeOrderCount,
  totalBatchCount,
}: Props) {
  const router = useRouter();
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [confirmOpen, setConfirmOpen] = useState(false);

  async function cancelAll() {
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
      ordersCancelled?: number;
      membersNotified?: number;
    };

    setSubmitting(false);
    setConfirmOpen(false);

    if (!response.ok) {
      setError(payload.error ?? "Could not cancel batches");
      return;
    }

    const cancelled = payload.cancelledCount ?? 0;
    const skipped = payload.skippedCount ?? 0;
    const orders = payload.ordersCancelled ?? 0;
    setMessage(
      cancelled > 0
        ? `${cancelled} batch${cancelled === 1 ? "" : "es"} cancelled${orders > 0 ? ` · ${orders} order${orders === 1 ? "" : "s"} cancelled` : ""}${skipped > 0 ? ` (${skipped} unchanged)` : ""}.`
        : "No batches were eligible to cancel.",
    );
    router.refresh();
  }

  const body =
    cancellableBatchCount === 0
      ? "No batches in this group can be cancelled."
      : `This will cancel up to ${cancellableBatchCount} batch${cancellableBatchCount === 1 ? "" : "es"}, including ${activeOrderCount} active order${activeOrderCount === 1 ? "" : "s"}, queue entries, and bids. Affected members will be notified. This cannot be undone.`;

  const noneCancellable =
    cancellableBatchCount === 0 && totalBatchCount > 0;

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
        onClick={() => setConfirmOpen(true)}
        disabled={submitting || cancellableBatchCount === 0}
        className="min-h-11 rounded-md border border-red-600 px-4 text-sm font-semibold text-red-700 disabled:cursor-not-allowed disabled:opacity-60"
        aria-disabled={submitting || cancellableBatchCount === 0}
      >
        Cancel all batches
      </button>
      {noneCancellable ? (
        <p className="text-sm text-neutral-600">
          No batches in this group can be cancelled — they are already cancelled,
          picked up, or otherwise complete.
        </p>
      ) : null}

      <ConfirmationDialog
        open={confirmOpen}
        title="Cancel all batches in this group?"
        body={body}
        confirmLabel="Cancel all batches"
        destructive
        submitting={submitting}
        onCancel={() => {
          if (!submitting) setConfirmOpen(false);
        }}
        onConfirm={() => void cancelAll()}
      />
    </div>
  );
}
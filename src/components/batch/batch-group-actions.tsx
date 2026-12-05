"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

import { ConfirmationDialog } from "@/components/ui/confirmation-dialog";

type DialogKind = "cancel" | "delete" | "archive" | null;

type Props = {
  creationEventId: string;
  productId: string;
  cancellableBatchCount: number;
  deletableBatchCount: number;
  archivableBatchCount: number;
  activeOrderCount: number;
  totalBatchCount: number;
  totalOrderCount: number;
};

export function BatchGroupActions({
  creationEventId,
  productId,
  cancellableBatchCount,
  deletableBatchCount,
  archivableBatchCount,
  activeOrderCount,
  totalBatchCount,
  totalOrderCount,
}: Props) {
  const router = useRouter();
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [dialog, setDialog] = useState<DialogKind>(null);

  const allDeletable =
    totalBatchCount > 0 && deletableBatchCount === totalBatchCount;
  const allArchivable =
    totalBatchCount > 0 && archivableBatchCount === totalBatchCount;

  async function runAction(kind: Exclude<DialogKind, null>) {
    setSubmitting(true);
    setError(null);
    setMessage(null);

    let url: string;
    let method: string;
    if (kind === "cancel") {
      url = `/api/batches/group/${creationEventId}/cancel`;
      method = "POST";
    } else if (kind === "delete") {
      url = `/api/batches/group/${creationEventId}`;
      method = "DELETE";
    } else {
      url = `/api/batches/group/${creationEventId}/archive`;
      method = "POST";
    }

    const response = await fetch(url, { method });
    const payload = (await response.json().catch(() => ({}))) as {
      error?: string;
      cancelledCount?: number;
      skippedCount?: number;
      ordersCancelled?: number;
      deletedCount?: number;
      archivedCount?: number;
    };

    setSubmitting(false);
    setDialog(null);

    if (!response.ok) {
      setError(payload.error ?? "Something went wrong");
      return;
    }

    if (kind === "delete" || kind === "archive") {
      router.push(`/producer/products/${productId}`);
      router.refresh();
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

  const cancelBody =
    cancellableBatchCount === 0
      ? "No batches in this group can be cancelled."
      : `This will cancel up to ${cancellableBatchCount} batch${cancellableBatchCount === 1 ? "" : "es"}, including ${activeOrderCount} active order${activeOrderCount === 1 ? "" : "s"}, queue entries, and bids. Affected members will be notified. This cannot be undone.`;

  const deleteBody = `This permanently removes all ${totalBatchCount} batches in this group. Every batch must have zero orders and be scheduled, open, or cancelled. This cannot be undone.`;

  const archiveBody =
    totalOrderCount > 0
      ? `This hides all ${totalBatchCount} batches from your product list. ${totalOrderCount} order${totalOrderCount === 1 ? "" : "s"} and history stay on the platform.`
      : `This hides all ${totalBatchCount} batches from your product list. Order history stays on the platform.`;

  const dialogCopy =
    dialog === "cancel"
      ? {
          title: "Cancel all batches in this group?",
          body: cancelBody,
          confirmLabel: "Cancel all batches",
          destructive: true,
        }
      : dialog === "delete"
        ? {
            title: "Delete all batches in this group?",
            body: deleteBody,
            confirmLabel: "Delete all batches",
            destructive: true,
          }
        : dialog === "archive"
          ? {
              title: "Archive all batches in this group?",
              body: archiveBody,
              confirmLabel: "Archive all batches",
              destructive: false,
            }
          : null;

  const noneCancellable =
    cancellableBatchCount === 0 && totalBatchCount > 0;
  const deleteBlocked = totalBatchCount > 0 && !allDeletable;
  const archiveBlocked = totalBatchCount > 0 && !allArchivable;

  return (
    <div className="flex flex-col gap-2">
      {message ? (
        <p
          className="rounded-md bg-primary-tint px-3 py-2 text-sm text-primary"
          role="status"
        >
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
        onClick={() => setDialog("cancel")}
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

      <button
        type="button"
        onClick={() => setDialog("delete")}
        disabled={submitting || !allDeletable}
        className="min-h-11 rounded-md border border-red-600 px-4 text-sm font-semibold text-red-700 disabled:cursor-not-allowed disabled:opacity-60"
        aria-disabled={submitting || !allDeletable}
      >
        Delete all batches
      </button>
      {deleteBlocked ? (
        <p className="text-sm text-neutral-600">
          Delete all is available only when every batch in the group has zero
          orders and is scheduled, open, or cancelled ({deletableBatchCount} of{" "}
          {totalBatchCount} qualify). Tap a batch below to delete or cancel it
          individually.
        </p>
      ) : null}

      <button
        type="button"
        onClick={() => setDialog("archive")}
        disabled={submitting || !allArchivable}
        className="min-h-11 rounded-md border border-neutral-300 px-4 text-sm font-semibold text-neutral-800 disabled:cursor-not-allowed disabled:opacity-60"
        aria-disabled={submitting || !allArchivable}
      >
        Archive all batches
      </button>
      {archiveBlocked ? (
        <p className="text-sm text-neutral-600">
          Archive all is available only when every batch qualifies ({archivableBatchCount}{" "}
          of {totalBatchCount} qualify). Batches with zero orders that are still
          open or scheduled must be deleted instead; tap a batch below to manage
          it individually.
        </p>
      ) : null}

      {dialogCopy ? (
        <ConfirmationDialog
          open={dialog !== null}
          title={dialogCopy.title}
          body={dialogCopy.body}
          confirmLabel={dialogCopy.confirmLabel}
          destructive={dialogCopy.destructive}
          submitting={submitting}
          onCancel={() => {
            if (!submitting) setDialog(null);
          }}
          onConfirm={() => {
            if (dialog) void runAction(dialog);
          }}
        />
      ) : null}
    </div>
  );
}
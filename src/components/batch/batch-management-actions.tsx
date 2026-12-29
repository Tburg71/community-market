"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";

import { ConfirmationDialog } from "@/components/ui/confirmation-dialog";

function canCancelBatchStatus(status: string): boolean {
  return ["scheduled", "open", "closed", "ready"].includes(status);
}

function canPauseBatchStatus(status: string): boolean {
  return status !== "cancelled" && status !== "picked_up";
}

function canCloseBatchEarlyStatus(
  status: string,
  closeAt: Date,
  now: Date,
): boolean {
  return status === "open" && closeAt.getTime() > now.getTime();
}

type Props = {
  batchId: string;
  productId: string;
  status: string;
  paused: boolean;
  closeAtIso: string;
  orderCount: number;
  activeOrderCount: number;
  openAuctionCount: number;
  canDelete: boolean;
  canArchive: boolean;
};

const MARK_READY_STATUSES = new Set(["open", "closed"]);

type DialogKind =
  | "markReady"
  | "pause"
  | "closeEarly"
  | "cancel"
  | "delete"
  | "archive"
  | null;

export function BatchManagementActions({
  batchId,
  productId,
  status,
  paused,
  closeAtIso,
  orderCount,
  activeOrderCount,
  openAuctionCount,
  canDelete,
  canArchive,
}: Props) {
  const router = useRouter();
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [dialog, setDialog] = useState<DialogKind>(null);

  const closeAt = useMemo(() => new Date(closeAtIso), [closeAtIso]);
  const canMarkReady = MARK_READY_STATUSES.has(status);
  const isReady = status === "ready";
  const isTerminal = status === "cancelled" || status === "picked_up";

  const showPause = canPauseBatchStatus(status) && !paused && !isTerminal;
  const showResume = canPauseBatchStatus(status) && paused && !isTerminal;
  const showCloseEarly =
    canCloseBatchEarlyStatus(status, closeAt, new Date()) && !paused;
  const showCancel = canCancelBatchStatus(status);

  const dialogCopy = useMemo(() => {
    switch (dialog) {
      case "markReady":
        return {
          title: "Mark this batch ready?",
          body:
            activeOrderCount > 0
              ? `Members with ${activeOrderCount} active order${activeOrderCount === 1 ? "" : "s"} will be notified.`
              : "Members with orders will be notified when orders exist.",
          confirmLabel: "Mark ready",
          destructive: false,
        };
      case "pause":
        return {
          title: "Pause this batch?",
          body:
            openAuctionCount > 0
              ? "New orders will be blocked. Existing orders stay active. The open bid will be cancelled and bidders notified."
              : "New orders will be blocked. Existing orders stay active.",
          confirmLabel: "Pause batch",
          destructive: false,
        };
      case "closeEarly":
        return {
          title: "Close this batch early?",
          body:
            "New orders will be blocked immediately. Existing orders are not changed.",
          confirmLabel: "Close early",
          destructive: false,
        };
      case "cancel":
        return {
          title: "Cancel this batch?",
          body: `This will cancel ${activeOrderCount} active order${activeOrderCount === 1 ? "" : "s"}, cancel queue entries and bids on this batch, release stock, and notify affected members. This cannot be undone.`,
          confirmLabel: "Cancel batch",
          destructive: true,
        };
      case "delete":
        return {
          title: "Delete this batch?",
          body:
            "This permanently removes the batch. It only works when there are no orders. This can't be undone.",
          confirmLabel: "Delete batch",
          destructive: true,
        };
      case "archive":
        return {
          title: "Archive this batch?",
          body:
            orderCount > 0
              ? `This hides the batch from your product list. ${orderCount} order${orderCount === 1 ? "" : "s"} and history stay on the platform.`
              : "This hides the batch from your product list. Order history stays on the platform.",
          confirmLabel: "Archive batch",
          destructive: false,
        };
      default:
        return null;
    }
  }, [dialog, activeOrderCount, openAuctionCount, orderCount]);

  async function runAction(kind: DialogKind) {
    if (!kind) return;

    setSubmitting(true);
    setError(null);
    setMessage(null);

    let url = "";
    if (kind === "markReady") url = `/api/batches/${batchId}/mark-ready`;
    if (kind === "pause") url = `/api/batches/${batchId}/pause`;
    if (kind === "closeEarly") url = `/api/batches/${batchId}/close-early`;
    if (kind === "cancel") url = `/api/batches/${batchId}/cancel`;
    if (kind === "delete") url = `/api/batches/${batchId}`;
    if (kind === "archive") url = `/api/batches/${batchId}/archive`;

    const method =
      kind === "delete" ? "DELETE" : kind === "archive" ? "POST" : "POST";
    const response = await fetch(url, { method });
    const payload = (await response.json().catch(() => ({}))) as Record<
      string,
      unknown
    > & { error?: string };

    setSubmitting(false);
    setDialog(null);

    if (!response.ok) {
      setError(payload.error ?? "Something went wrong");
      return;
    }

    if (kind === "markReady") {
      const already = payload.alreadyReady === true;
      const count = (payload.ordersUpdated as number | undefined) ?? 0;
      setMessage(
        already
          ? "Batch is already marked ready."
          : count > 0
            ? `Batch marked ready. ${count} order${count === 1 ? "" : "s"} updated.`
            : "Batch marked ready.",
      );
    } else if (kind === "pause") {
      const bidsLost = (payload.bidsLost as number | undefined) ?? 0;
      setMessage(
        bidsLost > 0
          ? "Batch paused. Open bid cancelled and bidders will be notified."
          : "Batch paused. New orders are blocked.",
      );
    } else if (kind === "closeEarly") {
      const already = payload.alreadyClosed === true;
      setMessage(
        already ? "This batch has already closed." : "Batch closed early.",
      );
    } else if (kind === "cancel") {
      const already = payload.alreadyCancelled === true;
      const members = (payload.membersNotified as number | undefined) ?? 0;
      setMessage(
        already
          ? "This batch is already cancelled."
          : members > 0
            ? `Batch cancelled. ${members} member${members === 1 ? "" : "s"} will be notified.`
            : "Batch cancelled.",
      );
    } else if (kind === "delete" || kind === "archive") {
      router.push(`/producer/products/${productId}`);
      router.refresh();
      return;
    }

    router.refresh();
  }

  async function resumeBatch() {
    setSubmitting(true);
    setError(null);
    const response = await fetch(`/api/batches/${batchId}/resume`, {
      method: "POST",
    });
    const payload = (await response.json().catch(() => ({}))) as {
      error?: string;
    };
    setSubmitting(false);
    if (!response.ok) {
      setError(payload.error ?? "Could not resume batch");
      return;
    }
    setMessage("Batch resumed. Buyers can place orders again when the batch is open.");
    router.refresh();
  }

  return (
    <section className="flex flex-col gap-3">
      {paused && !isTerminal ? (
        <p
          className="rounded-md bg-neutral-100 px-3 py-2 text-sm text-neutral-800"
          role="status"
        >
          This batch is paused. Buyers cannot place new orders.
        </p>
      ) : null}

      <h2 className="text-sm font-semibold text-neutral-900">Orders</h2>
      <p className="text-sm text-neutral-600">
        {orderCount === 0
          ? "No orders on this batch yet."
          : `${orderCount} order${orderCount === 1 ? "" : "s"} on this batch (${activeOrderCount} active).`}
      </p>

      <Link
        href={`/producer/orders?batchId=${batchId}`}
        className="min-h-11 rounded-md border border-primary px-4 py-2 text-center text-sm font-semibold text-primary"
      >
        View orders for this batch
      </Link>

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
          onClick={() => setDialog("markReady")}
        >
          Mark ready
        </button>
      ) : null}

      {isReady ? (
        <p className="text-sm text-neutral-600">
          Mark picked up and other batch controls ship in a later task.
        </p>
      ) : null}

      <div className="flex flex-col gap-2">
        {showCloseEarly ? (
          <button
            type="button"
            className="min-h-11 rounded-md border border-primary px-4 py-2 text-sm font-semibold text-primary disabled:opacity-60"
            disabled={submitting}
            onClick={() => setDialog("closeEarly")}
          >
            Close early
          </button>
        ) : null}
        {showPause ? (
          <button
            type="button"
            className="min-h-11 rounded-md border border-primary px-4 py-2 text-sm font-semibold text-primary disabled:opacity-60"
            disabled={submitting}
            onClick={() => setDialog("pause")}
          >
            Pause
          </button>
        ) : null}
        {showResume ? (
          <button
            type="button"
            className="min-h-11 rounded-md border border-primary px-4 py-2 text-sm font-semibold text-primary disabled:opacity-60"
            disabled={submitting}
            onClick={() => void resumeBatch()}
          >
            Resume
          </button>
        ) : null}
        {showCancel ? (
          <button
            type="button"
            className="min-h-11 rounded-md bg-danger px-4 py-2 text-sm font-semibold text-white disabled:opacity-60"
            disabled={submitting}
            onClick={() => setDialog("cancel")}
          >
            Cancel batch
          </button>
        ) : null}
        {canDelete ? (
          <button
            type="button"
            className="min-h-11 rounded-md border border-danger px-4 py-2 text-sm font-semibold text-danger disabled:opacity-60"
            disabled={submitting}
            onClick={() => setDialog("delete")}
          >
            Delete batch
          </button>
        ) : null}
        {canArchive ? (
          <button
            type="button"
            className="min-h-11 rounded-md border border-neutral-300 px-4 py-2 text-sm font-semibold text-neutral-800 disabled:opacity-60"
            disabled={submitting}
            onClick={() => setDialog("archive")}
          >
            Archive batch
          </button>
        ) : null}
      </div>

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
          onConfirm={() => void runAction(dialog)}
        />
      ) : null}
    </section>
  );
}
"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";

import type { AdminDisputeDetail } from "@/lib/admin/disputes/queries";

import { AdminReasonAction } from "./admin-reason-action";

const CLOSED_STATUSES: AdminDisputeDetail["status"][] = ["resolved", "dismissed"];

function NoShowAction({ disputeId }: { disputeId: string }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [party, setParty] = useState<"buyer" | "producer">("buyer");
  const [reason, setReason] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit() {
    setSubmitting(true);
    setError(null);
    try {
      const response = await fetch(
        `/api/admin/disputes/${disputeId}/mark-no-show`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ party, reason }),
        },
      );
      const body: { error?: string } = await response.json().catch(() => ({}));
      if (!response.ok) {
        setError(body.error ?? "Action failed");
        return;
      }
      setOpen(false);
      setReason("");
      router.refresh();
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="space-y-2">
      <button
        type="button"
        className="min-h-11 rounded-md border border-neutral-300 px-4 text-sm font-semibold text-neutral-800 hover:bg-neutral-50"
        onClick={() => setOpen((v) => !v)}
      >
        {open ? "Cancel" : "Mark no-show"}
      </button>
      {open ? (
        <div className="space-y-2 rounded-md border border-neutral-200 bg-neutral-50 p-3">
          <label className="block text-sm font-medium text-neutral-800">
            Who was the no-show?
            <select
              value={party}
              onChange={(e) => setParty(e.target.value as "buyer" | "producer")}
              className="mt-1 min-h-11 w-full rounded-md border border-neutral-300 px-3 text-sm"
            >
              <option value="buyer">Buyer</option>
              <option value="producer">Producer</option>
            </select>
          </label>
          <label className="block text-sm font-medium text-neutral-800">
            Reason (required)
            <textarea
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              rows={3}
              className="mt-1 w-full rounded-md border border-neutral-300 px-3 py-2 text-sm"
            />
          </label>
          {error ? (
            <p className="text-sm font-medium text-danger" role="alert">
              {error}
            </p>
          ) : null}
          <button
            type="button"
            disabled={submitting || reason.trim().length < 3}
            className="min-h-11 rounded-md bg-danger px-4 text-sm font-semibold text-white disabled:opacity-50"
            onClick={() => void submit()}
          >
            {submitting ? "Saving…" : "Confirm no-show"}
          </button>
        </div>
      ) : null}
    </div>
  );
}

export function AdminDisputeDetailView({ dispute }: { dispute: AdminDisputeDetail }) {
  const closed = CLOSED_STATUSES.includes(dispute.status);

  return (
    <div className="space-y-6">
      <p>
        <Link href="/admin/disputes" className="text-sm font-semibold text-primary">
          ← Disputes
        </Link>
      </p>

      <header className="space-y-1">
        <h1 className="text-2xl font-bold text-neutral-900">{dispute.displayRef}</h1>
        <p className="text-sm capitalize text-neutral-700">
          {dispute.status.replace("_", " ")} · Filed{" "}
          {new Date(dispute.createdAt).toLocaleDateString()}
        </p>
      </header>

      <section className="rounded-lg border border-neutral-200 bg-white p-4 shadow-sm">
        <h2 className="text-xs font-semibold uppercase tracking-wide text-neutral-500">
          Reporter
        </h2>
        <p className="mt-2 text-sm text-neutral-900">{dispute.reporterName}</p>
        <p className="text-sm text-neutral-700">
          Against: {dispute.counterpartyName}
        </p>
      </section>

      <section className="rounded-lg border border-neutral-200 bg-white p-4 shadow-sm">
        <h2 className="text-xs font-semibold uppercase tracking-wide text-neutral-500">
          Note
        </h2>
        <p className="mt-2 whitespace-pre-wrap text-sm text-neutral-800">
          {dispute.note}
        </p>
      </section>

      {dispute.orderId ? (
        <section className="rounded-lg border border-neutral-200 bg-white p-4 shadow-sm">
          <h2 className="text-xs font-semibold uppercase tracking-wide text-neutral-500">
            Order
          </h2>
          <p className="mt-2 text-sm">
            <Link
              href={`/admin/orders/${dispute.orderId}`}
              className="font-semibold text-primary"
            >
              {dispute.orderDisplayRef}
            </Link>
          </p>
        </section>
      ) : null}

      {dispute.resolutionNote ? (
        <section className="rounded-lg border border-neutral-200 bg-white p-4 shadow-sm">
          <h2 className="text-xs font-semibold uppercase tracking-wide text-neutral-500">
            Resolution
          </h2>
          <p className="mt-2 whitespace-pre-wrap text-sm text-neutral-800">
            {dispute.resolutionNote}
          </p>
          {dispute.noShowParty ? (
            <p className="mt-2 text-xs text-neutral-600">
              No-show party: {dispute.noShowParty}
            </p>
          ) : null}
        </section>
      ) : null}

      {!closed ? (
        <section className="rounded-lg border border-neutral-200 bg-white p-4 shadow-sm">
          <h2 className="text-xs font-semibold uppercase tracking-wide text-neutral-500">
            Actions
          </h2>
          <div className="mt-4 flex flex-col gap-4">
            {dispute.status === "open" ? (
              <AdminReasonAction
                label="Set investigating"
                endpoint={`/api/admin/disputes/${dispute.id}/investigating`}
                variant="secondary"
              />
            ) : null}
            <AdminReasonAction
              label="Resolve"
              endpoint={`/api/admin/disputes/${dispute.id}/resolve`}
              variant="secondary"
            />
            <AdminReasonAction
              label="Dismiss"
              endpoint={`/api/admin/disputes/${dispute.id}/dismiss`}
            />
            <NoShowAction disputeId={dispute.id} />
            {dispute.orderId ? (
              <AdminReasonAction
                label="Cancel order"
                endpoint={`/api/admin/disputes/${dispute.id}/cancel-order`}
              />
            ) : null}
          </div>
        </section>
      ) : (
        <p className="text-sm text-neutral-600">
          This dispute is closed and cannot be reopened.
        </p>
      )}
    </div>
  );
}
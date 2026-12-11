"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

import type { AdminUserDetail } from "@/lib/admin/user-management/service";

type ActionKind = "remove" | "promote" | "demote";

export function AdminUserDetailActions({
  user,
  viewerId,
}: {
  user: AdminUserDetail;
  viewerId: string;
}) {
  const router = useRouter();
  const [openAction, setOpenAction] = useState<ActionKind | null>(null);
  const [reason, setReason] = useState("");
  const [confirmRemove, setConfirmRemove] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const isFounder = user.roles.includes("founder");
  const isAdmin = user.roles.includes("admin") || isFounder;
  const canPromote = !user.removed && !isAdmin;
  const canDemote = !user.removed && user.roles.includes("admin") && !isFounder;
  const canRemove = !user.removed && !isFounder;

  async function submit(action: ActionKind) {
    setSubmitting(true);
    setError(null);
    try {
      const path =
        action === "remove"
          ? "remove"
          : action === "promote"
            ? "promote"
            : "demote";
      const response = await fetch(`/api/admin/users/${user.id}/${path}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ reason }),
      });
      const payload: { error?: string } = await response.json().catch(() => ({}));
      if (!response.ok) {
        setError(payload.error ?? "Action failed");
        return;
      }
      setOpenAction(null);
      setReason("");
      setConfirmRemove(false);
      router.refresh();
      if (action === "remove") {
        router.push("/admin/users");
      }
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <section className="space-y-3 rounded-lg border border-neutral-200 bg-white p-4 shadow-sm">
      <h2 className="text-xs font-semibold uppercase tracking-wide text-neutral-500">
        Actions
      </h2>
      {error ? (
        <p className="text-sm font-medium text-danger" role="alert">
          {error}
        </p>
      ) : null}
      <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap">
        {canPromote ? (
          <button
            type="button"
            className="min-h-11 rounded-md border border-neutral-300 px-4 text-sm font-semibold text-neutral-900"
            onClick={() => setOpenAction("promote")}
          >
            Promote to admin
          </button>
        ) : null}
        {canDemote ? (
          <button
            type="button"
            className="min-h-11 rounded-md border border-neutral-300 px-4 text-sm font-semibold text-neutral-900"
            onClick={() => setOpenAction("demote")}
          >
            Demote from admin
          </button>
        ) : null}
        {canRemove ? (
          <button
            type="button"
            className="min-h-11 rounded-md border border-danger/40 bg-danger/10 px-4 text-sm font-semibold text-danger"
            onClick={() => setOpenAction("remove")}
          >
            Remove
          </button>
        ) : null}
        {user.removed ? (
          <p className="text-sm text-neutral-600">This account has been removed.</p>
        ) : null}
        {isFounder && viewerId === user.id ? (
          <p className="text-sm text-neutral-600">
            Transfer the founder role before removing your own account.
          </p>
        ) : null}
      </div>

      {openAction ? (
        <div className="mt-2 space-y-3 border-t border-neutral-100 pt-4">
          <p className="text-sm text-neutral-800">
            {openAction === "remove"
              ? "Removing cancels active orders, queue entries, and bids, and anonymizes feedback. This cannot be undone."
              : openAction === "promote"
                ? "Grant admin access with full management privileges (except founder-only settings)."
                : "Revoke admin access. The person keeps their member and producer roles until removed separately."}
          </p>
          <label className="block text-sm font-medium text-neutral-800">
            Reason (required)
            <textarea
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              rows={3}
              className="mt-1 w-full rounded-md border border-neutral-300 px-3 py-2 text-sm"
            />
          </label>
          {openAction === "remove" ? (
            <label className="flex min-h-11 items-center gap-2 text-sm text-neutral-800">
              <input
                type="checkbox"
                checked={confirmRemove}
                onChange={(e) => setConfirmRemove(e.target.checked)}
                className="h-5 w-5"
              />
              I understand this will remove access and cancel in-flight activity.
            </label>
          ) : null}
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              disabled={
                submitting ||
                reason.trim().length < 3 ||
                (openAction === "remove" && !confirmRemove)
              }
              className="min-h-11 rounded-md bg-primary px-4 text-sm font-semibold text-white disabled:opacity-50"
              onClick={() => submit(openAction)}
            >
              {submitting ? "Saving…" : "Confirm"}
            </button>
            <button
              type="button"
              className="min-h-11 rounded-md border border-neutral-300 px-4 text-sm font-semibold"
              onClick={() => {
                setOpenAction(null);
                setReason("");
                setConfirmRemove(false);
                setError(null);
              }}
            >
              Cancel
            </button>
          </div>
        </div>
      ) : null}
    </section>
  );
}
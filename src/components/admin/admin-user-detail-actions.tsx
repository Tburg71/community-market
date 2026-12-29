"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

import type { AdminUserDetail } from "@/lib/admin/user-management/service";

type ActionKind =
  | "remove"
  | "promote"
  | "demote"
  | "grantProducer"
  | "revokeProducer";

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
  const [confirmGrantProducer, setConfirmGrantProducer] = useState(false);
  const [confirmRevokeProducer, setConfirmRevokeProducer] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const isFounder = user.roles.includes("founder");
  const isAdmin = user.roles.includes("admin") || isFounder;
  const isProducer = user.roles.includes("producer");
  const canGrantProducer = !user.removed && !isProducer;
  const canRevokeProducer = !user.removed && isProducer && !isFounder;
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
            : action === "demote"
              ? "demote"
              : action === "grantProducer"
                ? "grant-producer"
                : "revoke-producer";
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
      setConfirmGrantProducer(false);
      setConfirmRevokeProducer(false);
      router.refresh();
      if (action === "remove") {
        router.push("/admin/users");
      }
    } finally {
      setSubmitting(false);
    }
  }

  function actionDescription(action: ActionKind): string {
    switch (action) {
      case "remove":
        return "Removing cancels active orders, queue entries, and bids, and anonymizes feedback. This cannot be undone.";
      case "grantProducer":
        return "Grants producer access and sends the same welcome notifications as approving a producer application. Use after an offline appeal or when onboarding a member manually.";
      case "revokeProducer":
        return "Revokes producer access only. The person stays a member (and keeps admin roles if any). Open batches are cancelled, products paused, and producer-side activity is cleared per §9.2.";
      case "promote":
        return "Grant admin access with full management privileges (except founder-only settings).";
      case "demote":
        return "Revoke admin access. The person keeps their member and producer roles until removed separately.";
    }
  }

  function resetForm() {
    setOpenAction(null);
    setReason("");
    setConfirmRemove(false);
    setConfirmGrantProducer(false);
    setConfirmRevokeProducer(false);
    setError(null);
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
        {canGrantProducer ? (
          <button
            type="button"
            className="min-h-11 rounded-md border border-primary/40 bg-primary/10 px-4 text-sm font-semibold text-primary"
            onClick={() => setOpenAction("grantProducer")}
          >
            Grant producer
          </button>
        ) : null}
        {canRevokeProducer ? (
          <button
            type="button"
            className="min-h-11 rounded-md border border-danger/40 bg-danger/10 px-4 text-sm font-semibold text-danger"
            onClick={() => setOpenAction("revokeProducer")}
          >
            Revoke producer
          </button>
        ) : null}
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
            {actionDescription(openAction)}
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
          {openAction === "grantProducer" ? (
            <label className="flex min-h-11 items-center gap-2 text-sm text-neutral-800">
              <input
                type="checkbox"
                checked={confirmGrantProducer}
                onChange={(e) => setConfirmGrantProducer(e.target.checked)}
                className="h-5 w-5"
              />
              I confirm granting producer access to this member.
            </label>
          ) : null}
          {openAction === "revokeProducer" ? (
            <label className="flex min-h-11 items-center gap-2 text-sm text-neutral-800">
              <input
                type="checkbox"
                checked={confirmRevokeProducer}
                onChange={(e) => setConfirmRevokeProducer(e.target.checked)}
                className="h-5 w-5"
              />
              I understand this will cancel open batches and pause their products.
            </label>
          ) : null}
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              disabled={
                submitting ||
                reason.trim().length < 3 ||
                (openAction === "remove" && !confirmRemove) ||
                (openAction === "grantProducer" && !confirmGrantProducer) ||
                (openAction === "revokeProducer" && !confirmRevokeProducer)
              }
              className="min-h-11 rounded-md bg-primary px-4 text-sm font-semibold text-white disabled:opacity-50"
              onClick={() => submit(openAction)}
            >
              {submitting ? "Saving…" : "Confirm"}
            </button>
            <button
              type="button"
              className="min-h-11 rounded-md border border-neutral-300 px-4 text-sm font-semibold"
              onClick={resetForm}
            >
              Cancel
            </button>
          </div>
        </div>
      ) : null}
    </section>
  );
}
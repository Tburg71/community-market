"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

type AdminOption = { id: string; displayName: string; email: string };

export function FounderTransferForm({ admins }: { admins: AdminOption[] }) {
  const router = useRouter();
  const [targetPersonId, setTargetPersonId] = useState("");
  const [reason, setReason] = useState("");
  const [confirmed, setConfirmed] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit() {
    setSubmitting(true);
    setError(null);
    try {
      const response = await fetch("/api/admin/founder-transfer", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          targetPersonId,
          reason,
          confirmed: true,
        }),
      });
      const payload: { error?: string } = await response.json().catch(() => ({}));
      if (!response.ok) {
        setError(payload.error ?? "Transfer failed");
        return;
      }
      router.push("/admin/settings");
      router.refresh();
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="max-w-lg space-y-4 rounded-lg border border-neutral-200 bg-white p-4 shadow-sm">
      <p className="text-sm text-neutral-800">
        Transferring the founder role means you become a regular admin and the
        selected person can edit SystemConfig. The new founder cannot be demoted.
      </p>
      {error ? (
        <p className="text-sm font-medium text-danger" role="alert">
          {error}
        </p>
      ) : null}
      <label className="block text-sm font-medium text-neutral-800">
        Select new founder (must be an admin)
        <select
          value={targetPersonId}
          onChange={(e) => setTargetPersonId(e.target.value)}
          className="mt-1 w-full min-h-11 rounded-md border border-neutral-300 px-3 py-2 text-sm"
        >
          <option value="">Select an admin…</option>
          {admins.map((admin) => (
            <option key={admin.id} value={admin.id}>
              {admin.displayName} ({admin.email})
            </option>
          ))}
        </select>
      </label>
      <label className="block text-sm font-medium text-neutral-800">
        Reason
        <textarea
          value={reason}
          onChange={(e) => setReason(e.target.value)}
          rows={4}
          className="mt-1 w-full rounded-md border border-neutral-300 px-3 py-2 text-sm"
        />
      </label>
      <label className="flex min-h-11 items-start gap-2 text-sm text-neutral-800">
        <input
          type="checkbox"
          checked={confirmed}
          onChange={(e) => setConfirmed(e.target.checked)}
          className="mt-1 h-5 w-5"
        />
        I confirm transferring the founder role. Both parties will receive email
        notice.
      </label>
      <button
        type="button"
        disabled={
          submitting ||
          !targetPersonId ||
          reason.trim().length < 3 ||
          !confirmed ||
          admins.length === 0
        }
        className="min-h-11 w-full rounded-md bg-primary px-4 text-sm font-semibold text-white disabled:opacity-50 sm:w-auto"
        onClick={submit}
      >
        {submitting ? "Transferring…" : "Transfer founder role"}
      </button>
      {admins.length === 0 ? (
        <p className="text-sm text-neutral-600">
          Promote another admin before transferring the founder role.
        </p>
      ) : null}
    </div>
  );
}
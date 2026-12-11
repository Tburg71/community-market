"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

import type { PendingProducerApplicationRow } from "@/lib/producer-application/service";

type Props = {
  applications: PendingProducerApplicationRow[];
};

export function ProducerApplicationsView({ applications }: Props) {
  const router = useRouter();
  const [activeId, setActiveId] = useState<string | null>(null);
  const [reason, setReason] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submitDecision(
    applicationId: string,
    decision: "approved" | "denied",
  ) {
    setSubmitting(true);
    setError(null);
    try {
      const response = await fetch(
        `/api/admin/producer-applications/${applicationId}/decision`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ decision, reason }),
        },
      );
      const payload: { error?: string } = await response.json().catch(() => ({}));
      if (!response.ok) {
        setError(payload.error ?? "Decision failed");
        return;
      }
      setActiveId(null);
      setReason("");
      router.refresh();
    } finally {
      setSubmitting(false);
    }
  }

  if (applications.length === 0) {
    return (
      <p className="rounded-lg border border-dashed border-neutral-200 bg-white px-4 py-6 text-sm text-neutral-700">
        No pending producer applications.
      </p>
    );
  }

  return (
    <div className="space-y-4">
      {error ? (
        <p className="text-sm font-medium text-danger" role="alert">
          {error}
        </p>
      ) : null}
      <ul className="space-y-3">
        {applications.map((app) => (
          <li
            key={app.id}
            className="rounded-lg border border-neutral-200 bg-white p-4 shadow-sm"
          >
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div>
                <p className="font-semibold text-neutral-900">
                  {app.displayName}
                </p>
                <p className="text-sm text-neutral-700">
                  {app.email}
                  {app.postalCode ? ` · ${app.postalCode}` : ""}
                </p>
                {app.note ? (
                  <p className="mt-2 text-sm text-neutral-800">{app.note}</p>
                ) : (
                  <p className="mt-2 text-sm italic text-neutral-500">No note</p>
                )}
                <p className="mt-1 text-xs text-neutral-500">
                  Submitted{" "}
                  {new Date(app.createdAt as string | Date).toLocaleString()}
                </p>
              </div>
              <span className="rounded-full bg-[#FFF4E0] px-2 py-0.5 text-xs font-semibold text-[#B26A00]">
                Pending
              </span>
            </div>

            {activeId === app.id ? (
              <div className="mt-4 space-y-3 border-t border-neutral-100 pt-4">
                <label className="block text-sm font-semibold text-neutral-900">
                  Reason (required)
                  <textarea
                    required
                    aria-required="true"
                    minLength={3}
                    className="mt-2 min-h-20 w-full rounded-md border border-neutral-200 px-3 py-2 text-sm"
                    value={reason}
                    onChange={(event) => setReason(event.target.value)}
                  />
                </label>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    disabled={submitting || reason.trim().length < 3}
                    className="min-h-11 rounded-md bg-primary px-4 text-sm font-semibold text-white disabled:opacity-60"
                    onClick={() => submitDecision(app.id, "approved")}
                  >
                    Approve
                  </button>
                  <button
                    type="button"
                    disabled={submitting || reason.trim().length < 3}
                    className="min-h-11 rounded-md border border-danger px-4 text-sm font-semibold text-danger disabled:opacity-60"
                    onClick={() => submitDecision(app.id, "denied")}
                  >
                    Deny
                  </button>
                  <button
                    type="button"
                    className="min-h-11 px-4 text-sm font-semibold text-neutral-700"
                    onClick={() => {
                      setActiveId(null);
                      setReason("");
                    }}
                  >
                    Cancel
                  </button>
                </div>
              </div>
            ) : (
              <button
                type="button"
                className="mt-4 min-h-11 rounded-md border border-neutral-200 px-4 text-sm font-semibold text-neutral-900"
                onClick={() => {
                  setActiveId(app.id);
                  setReason("");
                  setError(null);
                }}
              >
                Review
              </button>
            )}
          </li>
        ))}
      </ul>
    </div>
  );
}
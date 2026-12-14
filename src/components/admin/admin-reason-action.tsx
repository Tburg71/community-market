"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

type Props = {
  label: string;
  endpoint: string;
  payload?: Record<string, unknown>;
  variant?: "danger" | "secondary";
  disabled?: boolean;
  disabledReason?: string;
  redirectOnSuccess?: string;
};

export function AdminReasonAction({
  label,
  endpoint,
  payload = {},
  variant = "danger",
  disabled,
  disabledReason,
  redirectOnSuccess,
}: Props) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit() {
    setSubmitting(true);
    setError(null);
    try {
      const response = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ reason, ...payload }),
      });
      const body: { error?: string } = await response.json().catch(() => ({}));
      if (!response.ok) {
        setError(body.error ?? "Action failed");
        return;
      }
      setOpen(false);
      setReason("");
      if (redirectOnSuccess) {
        router.push(redirectOnSuccess);
      } else {
        router.refresh();
      }
    } finally {
      setSubmitting(false);
    }
  }

  const buttonClass =
    variant === "danger" ?
      "border-danger text-danger hover:bg-danger/5"
    : "border-neutral-300 text-neutral-800 hover:bg-neutral-50";

  return (
    <div className="space-y-2">
      <button
        type="button"
        disabled={disabled}
        title={disabled ? disabledReason : undefined}
        className={`min-h-11 rounded-md border px-4 text-sm font-semibold disabled:cursor-not-allowed disabled:opacity-50 ${buttonClass}`}
        onClick={() => setOpen((v) => !v)}
      >
        {open ? "Cancel" : label}
      </button>
      {open ? (
        <div className="space-y-2 rounded-md border border-neutral-200 bg-neutral-50 p-3">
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
            disabled={submitting}
            className="min-h-11 rounded-md bg-danger px-4 text-sm font-semibold text-white disabled:opacity-50"
            onClick={() => void submit()}
          >
            {submitting ? "Saving…" : "Confirm"}
          </button>
        </div>
      ) : null}
    </div>
  );
}
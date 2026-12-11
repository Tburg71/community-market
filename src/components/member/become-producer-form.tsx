"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

type Props = {
  initialStatus: {
    status: "pending" | "denied" | "approved" | null;
    note: string | null;
    canSubmit: boolean;
    blockReason: string | null;
  };
};

export function BecomeProducerForm({ initialStatus }: Props) {
  const router = useRouter();
  const [note, setNote] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submitted, setSubmitted] = useState(initialStatus.status === "pending");

  if (!initialStatus.canSubmit) {
    return (
      <div className="space-y-4 px-4 py-4">
        {initialStatus.status === "pending" || submitted ? (
          <p className="rounded-lg border border-[#B26A00]/30 bg-[#FFF4E0] px-3 py-3 text-sm text-neutral-800">
            Your producer application is pending review. We will email you when
            an admin decides.
          </p>
        ) : null}
        {initialStatus.status === "denied" ? (
          <p className="rounded-lg border border-[#C62828]/20 bg-[#FDECEC] px-3 py-3 text-sm text-neutral-800">
            Your producer application was denied. Contact the founder to appeal —
            you cannot submit a new request from this screen.
          </p>
        ) : null}
        {initialStatus.blockReason ? (
          <p className="text-sm text-neutral-700">{initialStatus.blockReason}</p>
        ) : null}
      </div>
    );
  }

  async function onSubmit(event: React.FormEvent) {
    event.preventDefault();
    setSubmitting(true);
    setError(null);
    try {
      const response = await fetch("/api/settings/producer-application", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ note: note.trim() || undefined }),
      });
      const payload: { error?: string } = await response.json().catch(() => ({}));
      if (!response.ok) {
        setError(payload.error ?? "Could not submit application");
        return;
      }
      setSubmitted(true);
      router.refresh();
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <form onSubmit={onSubmit} className="space-y-4 px-4 py-4">
      <p className="text-sm text-neutral-700">
        Tell us what you plan to produce. An admin will review your request.
      </p>
      <label className="block text-sm font-semibold text-neutral-900">
        Note (optional)
        <textarea
          className="mt-2 min-h-24 w-full rounded-md border border-neutral-200 px-3 py-2 text-sm"
          maxLength={500}
          value={note}
          onChange={(event) => setNote(event.target.value)}
          placeholder="Eg. pasture-raised eggs, weekly batches"
        />
      </label>
      {error ? (
        <p className="text-sm font-medium text-danger" role="alert">
          {error}
        </p>
      ) : null}
      <button
        type="submit"
        disabled={submitting}
        className="flex h-11 w-full items-center justify-center rounded-md bg-primary font-semibold text-white disabled:opacity-60"
      >
        {submitting ? "Submitting…" : "Submit producer request"}
      </button>
    </form>
  );
}
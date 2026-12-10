"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

import { MemberInlineSubmitError } from "@/components/layout/member-sticky-cta-bar";

export function LeaveQueueButton({
  queueEntryId,
  redirectHref = "/activity",
}: {
  queueEntryId: string;
  redirectHref?: string;
}) {
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [confirming, setConfirming] = useState(false);

  async function leave() {
    setPending(true);
    setError(null);
    try {
      const res = await fetch(`/api/queue/${encodeURIComponent(queueEntryId)}`, {
        method: "DELETE",
      });
      const body: { error?: string } = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(body.error ?? "Could not leave queue");
      }
      router.push(redirectHref);
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not leave queue");
      setConfirming(false);
    } finally {
      setPending(false);
    }
  }

  if (confirming) {
    return (
      <div className="space-y-3">
        <p className="text-sm text-neutral-700">
          Leave the queue? You can join again later if the product is still
          sold out.
        </p>
        {error ? <MemberInlineSubmitError>{error}</MemberInlineSubmitError> : null}
        <div className="flex flex-col gap-2">
          <button
            type="button"
            disabled={pending}
            onClick={() => void leave()}
            className="flex h-12 w-full items-center justify-center rounded-md border border-neutral-300 bg-white text-sm font-semibold text-neutral-900 disabled:opacity-50"
          >
            {pending ? "Leaving…" : "Confirm leave queue"}
          </button>
          <button
            type="button"
            disabled={pending}
            onClick={() => setConfirming(false)}
            className="flex h-12 w-full items-center justify-center text-sm font-semibold text-primary"
          >
            Keep my spot
          </button>
        </div>
      </div>
    );
  }

  return (
    <button
      type="button"
      disabled={pending}
      onClick={() => setConfirming(true)}
      className="flex h-12 w-full items-center justify-center rounded-md border border-neutral-300 bg-white text-sm font-semibold text-neutral-900 disabled:opacity-50"
    >
      Leave queue
    </button>
  );
}
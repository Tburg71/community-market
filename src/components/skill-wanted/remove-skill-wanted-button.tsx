"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

export function RemoveSkillWantedButton({
  skillWantedId,
  skillLabel,
}: {
  skillWantedId: string;
  skillLabel: string;
}) {
  const router = useRouter();
  const [confirming, setConfirming] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleRemove() {
    setSubmitting(true);
    setError(null);
    try {
      const response = await fetch(`/api/skills-wanted/${skillWantedId}`, {
        method: "DELETE",
      });
      const data: { error?: string } = await response.json().catch(() => ({}));
      if (!response.ok) {
        setError(data.error ?? "Could not remove skill.");
        return;
      }
      router.push("/producer/settings/skills-wanted");
      router.refresh();
    } catch {
      setError("Could not remove skill.");
    } finally {
      setSubmitting(false);
      setConfirming(false);
    }
  }

  return (
    <div className="border-t border-neutral-200 p-4">
      {!confirming ? (
        <button
          type="button"
          className="min-h-11 w-full rounded-md border border-danger px-4 text-sm font-semibold text-danger"
          onClick={() => setConfirming(true)}
        >
          Remove skill
        </button>
      ) : (
        <div className="flex flex-col gap-2">
          <p className="text-sm text-neutral-700">
            Remove &quot;{skillLabel}&quot;? It will be hidden from browse but
            kept for existing orders.
          </p>
          <p className="flex gap-2">
            <button
              type="button"
              disabled={submitting}
              className="min-h-11 flex-1 rounded-md bg-danger px-4 text-sm font-semibold text-white disabled:opacity-60"
              onClick={handleRemove}
            >
              {submitting ? "Removing…" : "Confirm remove"}
            </button>
            <button
              type="button"
              className="min-h-11 flex-1 rounded-md border border-neutral-200 px-4 text-sm font-semibold"
              onClick={() => setConfirming(false)}
            >
              Cancel
            </button>
          </p>
        </div>
      )}
      {error ? (
        <p className="mt-2 text-sm text-danger" role="alert">
          {error}
        </p>
      ) : null}
    </div>
  );
}
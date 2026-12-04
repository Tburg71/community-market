"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";

import { BatchStatusInline } from "@/components/batch/batch-status-inline";
import { PausedBatchPill } from "@/components/batch/paused-batch-pill";
import { isBatchPauseVisible } from "@/lib/batch/producer-status-label";

export type ProducerProductBatchListItem = {
  id: string;
  status: string;
  paused: boolean;
  openAtLabel: string;
};

type Props = {
  batches: ProducerProductBatchListItem[];
};

export function ProducerProductBatchList({ batches }: Props) {
  const router = useRouter();
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function resumeBatch(batchId: string) {
    setBusyId(batchId);
    setError(null);

    const response = await fetch(`/api/batches/${batchId}/resume`, {
      method: "POST",
    });
    const payload = (await response.json().catch(() => ({}))) as {
      error?: string;
    };

    setBusyId(null);

    if (!response.ok) {
      setError(payload.error ?? "Could not resume batch");
      return;
    }

    router.refresh();
  }

  if (batches.length === 0) {
    return <p className="text-sm text-neutral-500">No batches yet.</p>;
  }

  return (
    <div className="flex flex-col gap-2">
      {error ? (
        <p className="rounded-md bg-danger/10 px-3 py-2 text-sm text-danger" role="alert">
          {error}
        </p>
      ) : null}
      <ul className="flex flex-col gap-2">
        {batches.map((batch) => {
          const pausedVisible = isBatchPauseVisible(batch.status, batch.paused);
          return (
            <li
              key={batch.id}
              className={
                pausedVisible
                  ? "rounded-md border-2 border-amber-400 bg-amber-50 p-3 text-sm shadow-sm"
                  : "rounded-md border border-neutral-200 bg-white p-3 text-sm"
              }
            >
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <Link
                      href={`/producer/batches/${batch.id}`}
                      className="font-semibold text-primary"
                    >
                      <BatchStatusInline
                        status={batch.status}
                        paused={batch.paused}
                      />
                    </Link>
                    {pausedVisible ? <PausedBatchPill /> : null}
                  </div>
                  <p className="mt-1 text-neutral-600">
                    Opens {batch.openAtLabel}
                  </p>
                  {pausedVisible ? (
                    <p className="mt-1 text-xs text-amber-900/90">
                      New orders blocked — resume here or open the batch for
                      more actions.
                    </p>
                  ) : null}
                </div>
                {pausedVisible ? (
                  <button
                    type="button"
                    className="min-h-11 shrink-0 rounded-md border border-primary bg-white px-4 py-2 text-sm font-semibold text-primary disabled:opacity-60"
                    disabled={busyId !== null}
                    onClick={() => void resumeBatch(batch.id)}
                    aria-busy={busyId === batch.id}
                  >
                    {busyId === batch.id ? "Resuming…" : "Resume"}
                  </button>
                ) : null}
              </div>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
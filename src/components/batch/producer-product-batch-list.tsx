"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { Layers } from "lucide-react";

import { BatchStatusInline } from "@/components/batch/batch-status-inline";
import { PausedBatchPill } from "@/components/batch/paused-batch-pill";
import { ProducerListingBadge } from "@/components/batch/producer-listing-badge";
import {
  PRODUCER_PRODUCT_BATCH_LIST_INITIAL_VISIBLE,
  isBatchPauseVisible,
} from "@/lib/batch/producer-status-label";
import { sectionProductBatchList } from "@/lib/batch/product-batch-list-sections";
import { foodListingStyleFromBatch } from "@/lib/product/food-fulfillment-kind";

export type ProducerProductBatchListItem = {
  id: string;
  status: string;
  paused: boolean;
  openAtLabel: string;
  closeAtLabel: string;
  creationEventId: string;
  isInMultiBatchGroup: boolean;
  mode: string;
  sourceOfferingBatchId: string | null;
  groupRowLabel: string;
};

type Props = {
  batches: ProducerProductBatchListItem[];
  showFoodListingBadges?: boolean;
};

export function ProducerProductBatchList({
  batches,
  showFoodListingBadges = false,
}: Props) {
  const router = useRouter();
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [expanded, setExpanded] = useState(false);
  const visibleBatches = useMemo(() => {
    if (expanded) return batches;
    return batches.slice(0, PRODUCER_PRODUCT_BATCH_LIST_INITIAL_VISIBLE);
  }, [batches, expanded]);
  const sections = useMemo(
    () => sectionProductBatchList(visibleBatches),
    [visibleBatches],
  );
  const showExpand = batches.length > PRODUCER_PRODUCT_BATCH_LIST_INITIAL_VISIBLE;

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
        {sections.map((section) => {
          if (section.kind === "single") {
            return (
              <BatchListRow
                key={section.batch.id}
                batch={section.batch}
                busyId={busyId}
                showFoodListingBadges={showFoodListingBadges}
                onResume={resumeBatch}
              />
            );
          }

          const groupLabel =
            section.batches.length === 1
              ? "Part of batch group"
              : `${section.batches.length}-batch group`;

          return (
            <li
              key={`group-${section.creationEventId}-${section.batches[0].id}`}
              className="rounded-md border border-primary/25 border-l-4 border-l-primary bg-primary-tint/35 p-2"
            >
              <div className="mb-2 flex items-center justify-between gap-2 px-1">
                <Link
                  href={`/producer/batches/group/${section.creationEventId}`}
                  className="inline-flex min-h-9 items-center gap-1.5 rounded-full border border-primary/35 bg-white px-2.5 py-1 text-xs font-semibold uppercase tracking-wide text-primary"
                >
                  <Layers className="h-3.5 w-3.5 shrink-0" aria-hidden />
                  Group
                </Link>
                <Link
                  href={`/producer/batches/group/${section.creationEventId}`}
                  className="text-xs font-medium text-neutral-600 underline-offset-2 hover:text-primary hover:underline"
                >
                  {groupLabel}
                </Link>
              </div>
              <ul className="flex flex-col gap-2">
                {section.batches.map((batch) => (
                  <BatchListRow
                    key={batch.id}
                    batch={batch}
                    busyId={busyId}
                    nestedInGroup
                    showFoodListingBadges={showFoodListingBadges}
                    onResume={resumeBatch}
                  />
                ))}
              </ul>
            </li>
          );
        })}
      </ul>
      {showExpand ? (
        <button
          type="button"
          className="min-h-11 text-sm font-semibold text-primary"
          onClick={() => setExpanded((value) => !value)}
        >
          {expanded
            ? "Show fewer"
            : `Show all ${batches.length} batches`}
        </button>
      ) : null}
    </div>
  );
}

function BatchListRow({
  batch,
  busyId,
  nestedInGroup = false,
  showFoodListingBadges,
  onResume,
}: {
  batch: ProducerProductBatchListItem;
  busyId: string | null;
  nestedInGroup?: boolean;
  showFoodListingBadges: boolean;
  onResume: (batchId: string) => void;
}) {
  const pausedVisible = isBatchPauseVisible(batch.status, batch.paused);
  const listingStyle =
    showFoodListingBadges &&
    foodListingStyleFromBatch({
      mode: batch.mode as "batch" | "made_to_order",
      sourceOfferingBatchId: batch.sourceOfferingBatchId,
    });

  const rowClass = pausedVisible
    ? nestedInGroup
      ? "rounded-md border-2 border-amber-400 bg-amber-50 p-3 text-sm shadow-sm"
      : "rounded-md border-2 border-amber-400 bg-amber-50 p-3 text-sm shadow-sm"
    : nestedInGroup
      ? "rounded-md border border-neutral-200/90 bg-white p-3 text-sm pl-4"
      : "rounded-md border border-neutral-200 bg-white p-3 text-sm";

  const content = (
    <div className="flex items-start justify-between gap-3">
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-2">
          <Link
            href={`/producer/batches/${batch.id}`}
            className="font-semibold text-primary"
          >
            <BatchStatusInline status={batch.status} paused={batch.paused} />
          </Link>
          {listingStyle ? <ProducerListingBadge style={listingStyle} /> : null}
          {pausedVisible ? <PausedBatchPill /> : null}
        </div>
        {nestedInGroup ? (
          <p className="mt-1 text-sm font-medium text-neutral-800">
            {batch.groupRowLabel}
          </p>
        ) : null}
        <p
          className={
            nestedInGroup
              ? "mt-0.5 text-xs text-neutral-600"
              : "mt-1 text-sm text-neutral-600"
          }
        >
          Opens {batch.openAtLabel} · Closes {batch.closeAtLabel}
        </p>
        {pausedVisible ? (
          <p className="mt-1 text-xs text-amber-900/90">
            New orders blocked — resume here or open the batch for more actions.
          </p>
        ) : null}
      </div>
      {pausedVisible ? (
        <button
          type="button"
          className="min-h-11 shrink-0 rounded-md border border-primary bg-white px-4 py-2 text-sm font-semibold text-primary disabled:opacity-60"
          disabled={busyId !== null}
          onClick={() => void onResume(batch.id)}
          aria-busy={busyId === batch.id}
        >
          {busyId === batch.id ? "Resuming…" : "Resume"}
        </button>
      ) : null}
    </div>
  );

  if (nestedInGroup) {
    return (
      <li className={rowClass}>
        <div className="border-l-2 border-primary/30 pl-2">{content}</div>
      </li>
    );
  }

  return <li className={rowClass}>{content}</li>;
}
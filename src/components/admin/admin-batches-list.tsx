"use client";

import {
  AdminLoadMoreFooter,
  formatAdminLoadMoreCountHint,
} from "@/components/admin/admin-load-more";
import { useAdminCursorList } from "@/components/admin/use-admin-cursor-list";
import type { AdminBatchListRow } from "@/lib/admin/override/queries";

import { AdminReasonAction } from "./admin-reason-action";

type BatchRowWire = Omit<AdminBatchListRow, "openAt" | "closeAt"> & {
  openAt: string;
  closeAt: string;
};

function deserializeBatch(row: BatchRowWire): AdminBatchListRow {
  return {
    ...row,
    openAt: new Date(row.openAt),
    closeAt: new Date(row.closeAt),
  };
}

export function AdminBatchesList({
  initialBatches,
  initialNextCursor,
  totalCount,
  status,
}: {
  initialBatches: AdminBatchListRow[];
  initialNextCursor: string | null;
  totalCount: number;
  status: string;
}) {
  const { items, nextCursor, totalCount: total, loadingMore, loadMoreError, loadMore } =
    useAdminCursorList<AdminBatchListRow, BatchRowWire>({
      listKey: "batches",
      initialItems: initialBatches,
      initialNextCursor,
      initialTotalCount: totalCount,
      resetKey: status,
      buildUrl: (cursor) => {
        const params = new URLSearchParams({ cursor });
        if (status && status !== "all") params.set("status", status);
        return `/api/admin/batches?${params.toString()}`;
      },
      deserialize: deserializeBatch,
      errorMessage: "Could not load more batches. Try again.",
    });

  if (items.length === 0) {
    return (
      <p className="rounded-lg border border-dashed border-neutral-200 bg-white px-4 py-6 text-sm text-neutral-700">
        No batches match this filter.
      </p>
    );
  }

  const countHint = formatAdminLoadMoreCountHint(
    items.length,
    total,
    "batch",
    "batches",
  );

  return (
    <div className="space-y-4">
      <ul className="space-y-3">
        {items.map((batch) => (
          <li
            key={batch.id}
            className="rounded-lg border border-neutral-200 bg-white p-4 shadow-sm"
          >
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div>
                <p className="font-semibold text-neutral-900">
                  {batch.productName} · {batch.producerName}
                </p>
                <p className="text-sm text-neutral-700">
                  {batch.availableQuantity != null ?
                    `${batch.availableQuantity} available`
                  : "Made to order"}{" "}
                  · {batch.orderCount} orders
                </p>
              </div>
              <span className="rounded-full bg-neutral-100 px-2 py-0.5 text-xs font-medium capitalize text-neutral-700">
                {batch.status}
                {batch.paused ? " · paused" : ""}
              </span>
            </div>
            <p className="mt-2 text-xs text-neutral-500">
              Opens {batch.openAt.toLocaleString()} · closes{" "}
              {batch.closeAt.toLocaleString()}
            </p>
            {batch.canCancel ? (
              <div className="mt-3">
                <AdminReasonAction
                  label="Cancel batch"
                  endpoint={`/api/admin/batches/${batch.id}/cancel`}
                />
              </div>
            ) : (
              <p className="mt-3 text-xs text-neutral-500">
                Cancel unavailable for terminal batches.
              </p>
            )}
          </li>
        ))}
      </ul>
      <AdminLoadMoreFooter
        countHint={countHint}
        nextCursor={nextCursor}
        loadingMore={loadingMore}
        loadMoreError={loadMoreError}
        onLoadMore={loadMore}
      />
    </div>
  );
}
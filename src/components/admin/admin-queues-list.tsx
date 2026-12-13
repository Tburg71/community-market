"use client";

import {
  AdminLoadMoreFooter,
  formatAdminLoadMoreCountHint,
} from "@/components/admin/admin-load-more";
import { useAdminCursorList } from "@/components/admin/use-admin-cursor-list";
import type { AdminQueueListRow } from "@/lib/admin/override/queries";

type QueueRowWire = Omit<AdminQueueListRow, "targetDate" | "joinedAt"> & {
  targetDate: string | null;
  joinedAt: string;
};

function deserializeQueueEntry(row: QueueRowWire): AdminQueueListRow {
  return {
    ...row,
    targetDate: row.targetDate ? new Date(row.targetDate) : null,
    joinedAt: new Date(row.joinedAt),
  };
}

export function AdminQueuesList({
  initialEntries,
  initialNextCursor,
  totalCount,
}: {
  initialEntries: AdminQueueListRow[];
  initialNextCursor: string | null;
  totalCount: number;
}) {
  const { items, nextCursor, totalCount: total, loadingMore, loadMoreError, loadMore } =
    useAdminCursorList<AdminQueueListRow, QueueRowWire>({
      listKey: "entries",
      initialItems: initialEntries,
      initialNextCursor,
      initialTotalCount: totalCount,
      resetKey: "queues",
      buildUrl: (cursor) =>
        `/api/admin/queues?${new URLSearchParams({ cursor }).toString()}`,
      deserialize: deserializeQueueEntry,
      errorMessage: "Could not load more queue entries. Try again.",
    });

  if (items.length === 0) {
    return (
      <p className="rounded-lg border border-dashed border-neutral-200 bg-white px-4 py-6 text-sm text-neutral-700">
        No queue entries.
      </p>
    );
  }

  const countHint = formatAdminLoadMoreCountHint(
    items.length,
    total,
    "entry",
    "entries",
  );

  return (
    <div className="space-y-4">
      <ul className="space-y-3">
        {items.map((entry) => (
          <li
            key={entry.id}
            className="rounded-lg border border-neutral-200 bg-white p-4 shadow-sm"
          >
            <p className="font-semibold text-neutral-900">
              {entry.productName} · {entry.producerName}
            </p>
            <p className="text-sm text-neutral-700">
              {entry.memberName} · qty {entry.quantity} · position{" "}
              {entry.position}
            </p>
            <p className="mt-1 text-xs capitalize text-neutral-500">
              {entry.status}
              {entry.targetDate ?
                ` · target ${entry.targetDate.toLocaleDateString()}`
              : ""}{" "}
              · joined {entry.joinedAt.toLocaleString()}
            </p>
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
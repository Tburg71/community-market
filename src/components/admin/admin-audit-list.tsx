"use client";

import {
  AdminLoadMoreFooter,
  formatAdminLoadMoreCountHint,
} from "@/components/admin/admin-load-more";
import { useAdminCursorList } from "@/components/admin/use-admin-cursor-list";
import type { AdminAuditLogRow } from "@/lib/admin/override/queries";

type AuditRowWire = Omit<AdminAuditLogRow, "createdAt"> & { createdAt: string };

function deserializeAuditRow(row: AuditRowWire): AdminAuditLogRow {
  return { ...row, createdAt: new Date(row.createdAt) };
}

export function AdminAuditList({
  initialRows,
  initialNextCursor,
  totalCount,
  actionFilter,
}: {
  initialRows: AdminAuditLogRow[];
  initialNextCursor: string | null;
  totalCount: number;
  actionFilter?: string;
}) {
  const { items, nextCursor, totalCount: total, loadingMore, loadMoreError, loadMore } =
    useAdminCursorList<AdminAuditLogRow, AuditRowWire>({
      listKey: "rows",
      initialItems: initialRows,
      initialNextCursor,
      initialTotalCount: totalCount,
      resetKey: actionFilter ?? "all",
      buildUrl: (cursor) => {
        const params = new URLSearchParams({ cursor });
        if (actionFilter) params.set("action", actionFilter);
        return `/api/admin/audit?${params.toString()}`;
      },
      deserialize: deserializeAuditRow,
      errorMessage: "Could not load more audit entries. Try again.",
    });

  if (items.length === 0) {
    return (
      <p className="rounded-lg border border-dashed border-neutral-200 bg-white px-4 py-6 text-sm text-neutral-700">
        No admin actions recorded yet.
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
        {items.map((row) => (
          <li
            key={row.id}
            className="rounded-lg border border-neutral-200 bg-white p-4 shadow-sm"
          >
            <p className="text-sm font-medium text-neutral-900">
              {row.adminName} · {row.action.replace(/_/g, " ")}
            </p>
            <p className="text-sm text-neutral-700">{row.reason}</p>
            <p className="mt-1 text-xs text-neutral-500">
              {row.targetEntityType}
              {row.targetEntityId ? ` ${row.targetEntityId}` : ""}
              {row.targetPersonName ? ` · ${row.targetPersonName}` : ""} ·{" "}
              {row.createdAt.toLocaleString()}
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
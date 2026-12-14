"use client";

import Link from "next/link";

import {
  AdminLoadMoreFooter,
  formatAdminLoadMoreCountHint,
} from "@/components/admin/admin-load-more";
import { useAdminCursorList } from "@/components/admin/use-admin-cursor-list";
import type { AdminProductListRow } from "@/lib/admin/override/queries";

function formatPrice(cents: number | null): string {
  if (cents == null) return "Trade";
  return `$${(cents / 100).toFixed(2)}`;
}

function statusBadge(status: AdminProductListRow["status"]) {
  if (status === "draft") {
    return (
      <span className="rounded-full bg-neutral-200 px-2 py-0.5 text-xs font-semibold text-neutral-700">
        Draft
      </span>
    );
  }
  if (status === "paused") {
    return (
      <span className="rounded-full bg-amber-100 px-2 py-0.5 text-xs font-semibold text-amber-900">
        Paused
      </span>
    );
  }
  return (
    <span className="rounded-full bg-green-100 px-2 py-0.5 text-xs font-semibold text-green-900">
      Active
    </span>
  );
}

export function AdminProductsList({
  initialProducts,
  initialNextCursor,
  totalCount,
  filterKey,
  grouping,
  status,
  producerId,
}: {
  initialProducts: AdminProductListRow[];
  initialNextCursor: string | null;
  totalCount: number;
  filterKey: string;
  grouping: string;
  status: string;
  producerId: string;
}) {
  const { items, nextCursor, totalCount: total, loadingMore, loadMoreError, loadMore } =
    useAdminCursorList<AdminProductListRow, AdminProductListRow>({
      listKey: "products",
      initialItems: initialProducts,
      initialNextCursor,
      initialTotalCount: totalCount,
      resetKey: filterKey,
      buildUrl: (cursor) => {
        const params = new URLSearchParams({ cursor });
        if (grouping && grouping !== "all") params.set("grouping", grouping);
        if (status && status !== "all") params.set("status", status);
        if (producerId) params.set("producerId", producerId);
        return `/api/admin/products?${params.toString()}`;
      },
      deserialize: (item) => item,
      errorMessage: "Could not load more products. Try again.",
    });

  if (items.length === 0) {
    return (
      <p className="rounded-lg border border-dashed border-neutral-200 bg-white px-4 py-6 text-sm text-neutral-700">
        No products match this filter.
      </p>
    );
  }

  const countHint = formatAdminLoadMoreCountHint(
    items.length,
    total,
    "product",
    "products",
  );

  return (
    <div className="space-y-4">
      <ul className="space-y-3">
        {items.map((product) => {
          const thumbAlt = `${product.name} thumbnail`;
          return (
            <li key={product.id}>
              <Link
                href={`/admin/products/${product.id}`}
                className="flex min-h-11 gap-3 rounded-lg border border-neutral-200 bg-white p-4 shadow-sm transition hover:border-primary/40"
              >
                {product.thumbnailUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={product.thumbnailUrl}
                    alt={thumbAlt}
                    className="h-16 w-16 shrink-0 rounded-md object-cover"
                  />
                ) : (
                  <div
                    className="flex h-16 w-16 shrink-0 items-center justify-center rounded-md bg-neutral-100 text-xs text-neutral-500"
                    aria-hidden
                  >
                    No photo
                  </div>
                )}
                <div className="min-w-0 flex-1">
                  <p className="flex flex-wrap items-center gap-2 font-semibold text-neutral-900">
                    {product.name}
                    {statusBadge(product.status)}
                  </p>
                  <p className="text-sm text-neutral-700">
                    {product.producerName} ·{" "}
                    {product.grouping === "food" ? "Food" : "Livestock"}
                  </p>
                  <p className="text-sm text-neutral-600">
                    {formatPrice(product.priceCents)} · {product.activeBatchCount}{" "}
                    active batch
                    {product.activeBatchCount === 1 ? "" : "es"}
                  </p>
                </div>
              </Link>
            </li>
          );
        })}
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
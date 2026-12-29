"use client";

import Link from "next/link";

import {
  AdminLoadMoreFooter,
  formatAdminLoadMoreCountHint,
} from "@/components/admin/admin-load-more";
import { useAdminCursorList } from "@/components/admin/use-admin-cursor-list";
import type { AdminOrderListRow } from "@/lib/admin/override/queries";

type OrderRowWire = Omit<AdminOrderListRow, "requestedAt"> & {
  requestedAt: string;
};

function deserializeOrder(row: OrderRowWire): AdminOrderListRow {
  return {
    ...row,
    requestedAt: new Date(row.requestedAt),
  };
}

export function AdminOrdersList({
  initialOrders,
  initialNextCursor,
  totalCount,
}: {
  initialOrders: AdminOrderListRow[];
  initialNextCursor: string | null;
  totalCount: number;
}) {
  const { items, nextCursor, totalCount: total, loadingMore, loadMoreError, loadMore } =
    useAdminCursorList<AdminOrderListRow, OrderRowWire>({
      listKey: "orders",
      initialItems: initialOrders,
      initialNextCursor,
      initialTotalCount: totalCount,
      resetKey: "orders",
      buildUrl: (cursor) =>
        `/api/admin/orders?${new URLSearchParams({ cursor }).toString()}`,
      deserialize: deserializeOrder,
      errorMessage: "Could not load more orders. Try again.",
    });

  if (items.length === 0) {
    return (
      <p className="rounded-lg border border-dashed border-neutral-200 bg-white px-4 py-6 text-sm text-neutral-700">
        No orders yet.
      </p>
    );
  }

  const countHint = formatAdminLoadMoreCountHint(
    items.length,
    total,
    "order",
  );

  return (
    <div className="space-y-4">
      <ul className="space-y-3">
        {items.map((order) => (
          <li key={order.ref}>
            <Link
              href={`/admin/orders/${order.ref}`}
              className="block rounded-lg border border-neutral-200 bg-white p-4 shadow-sm transition hover:border-primary/40"
            >
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <p className="font-semibold text-neutral-900">
                    #{order.displayRef} · {order.productSummary}
                  </p>
                  <p className="text-sm text-neutral-700">
                    {order.memberName} → {order.producerName}
                  </p>
                </div>
                <span className="rounded-full bg-neutral-100 px-2 py-0.5 text-xs font-medium capitalize text-neutral-700">
                  {order.status}
                </span>
              </div>
              <p className="mt-2 text-sm text-neutral-600">
                {order.fulfillmentMethod === "delivery" && order.buyerPostalCode ?
                  `Delivery · buyer ZIP ${order.buyerPostalCode}`
                : order.pickupAddressLine ?
                  `Pickup · ${order.pickupAddressLine}`
                : order.fulfillmentMethod}
              </p>
            </Link>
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
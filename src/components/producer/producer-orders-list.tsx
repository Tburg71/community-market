"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useState } from "react";

import type {
  ProducerOrderBatchFilterHeaderDto,
  ProducerOrderListGroupDto,
  ProducerOrderListItemDto,
} from "@/lib/order/producer-order-types";
import type { OrderStatus } from "@prisma/client";

const FILTERS: Array<{ id: OrderStatus | "all"; label: string }> = [
  { id: "all", label: "All" },
  { id: "ordered", label: "Ordered" },
  { id: "ready", label: "Ready" },
  { id: "picked_up", label: "Picked up" },
  { id: "cancelled", label: "Cancelled" },
];

function StatusPill({ label }: { label: string }) {
  return (
    <span className="shrink-0 rounded-full bg-neutral-100 px-2 py-0.5 text-xs font-semibold text-neutral-700">
      {label}
    </span>
  );
}

function OrderRow({ order }: { order: ProducerOrderListItemDto }) {
  const fulfillment =
    order.fulfillmentMethod === "delivery" ? "Delivery" : "Pickup";
  return (
    <Link
      href={`/producer/orders/${order.ref}`}
      className="flex min-h-11 flex-col gap-1 rounded-md border border-neutral-200 bg-white p-4 shadow-card"
    >
      <div className="flex items-start justify-between gap-2">
        <p className="font-semibold text-neutral-900">
          {order.buyerFirstName} · {order.productSummary}
        </p>
        <StatusPill label={order.statusLabel} />
      </div>
      <p className="text-sm text-neutral-600">{order.placedLine}</p>
      <p className="text-sm text-neutral-600">
        {order.pickupDateLabel} · {fulfillment}
      </p>
      <p className="text-sm text-neutral-700">
        {order.paymentLine}
        {order.deliveryFeeLabel ? ` · ${order.deliveryFeeLabel}` : ""}
      </p>
    </Link>
  );
}

export function ProducerOrdersList({
  initialGroups,
  initialFilter,
  batchFilterHeader,
  batchId,
}: {
  initialGroups: ProducerOrderListGroupDto[];
  initialFilter: OrderStatus | "all";
  batchFilterHeader: ProducerOrderBatchFilterHeaderDto | null;
  batchId?: string;
}) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [groups, setGroups] = useState(initialGroups);
  const [filter, setFilter] = useState<OrderStatus | "all">(initialFilter);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    setGroups(initialGroups);
    setFilter(initialFilter);
  }, [initialGroups, initialFilter]);

  const load = useCallback(
    async (next: OrderStatus | "all") => {
      setLoading(true);
      try {
        const params = new URLSearchParams();
        if (next !== "all") params.set("status", next);
        if (batchId) params.set("batchId", batchId);
        const qs = params.toString();
        const res = await fetch(`/api/producer/orders${qs ? `?${qs}` : ""}`);
        if (!res.ok) return;
        const data = (await res.json()) as {
          groups: ProducerOrderListGroupDto[];
        };
        setGroups(data.groups);
      } finally {
        setLoading(false);
      }
    },
    [batchId],
  );

  const onFilter = (next: OrderStatus | "all") => {
    setFilter(next);
    const params = new URLSearchParams(searchParams.toString());
    if (next === "all") {
      params.delete("status");
    } else {
      params.set("status", next);
    }
    if (batchId) params.set("batchId", batchId);
    const query = params.toString();
    router.replace(query ? `/producer/orders?${query}` : "/producer/orders", {
      scroll: false,
    });
    void load(next);
  };

  const empty = groups.every((g) => g.orders.length === 0);

  return (
    <div className="flex flex-col gap-4">
      {batchFilterHeader ? (
        <div className="flex flex-col gap-2 rounded-md border border-neutral-200 bg-white p-4">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <p className="text-sm font-semibold text-neutral-900">
                {batchFilterHeader.productName}
              </p>
              <p className="text-sm text-neutral-600">
                {batchFilterHeader.subtitleLine}
              </p>
            </div>
            <Link
              href={`/producer/batches/${batchFilterHeader.batchId}`}
              className="shrink-0 text-sm font-semibold text-primary"
            >
              Batch
            </Link>
          </div>
          <Link
            href="/producer/orders"
            className="text-sm font-semibold text-neutral-600"
          >
            Show all orders
          </Link>
        </div>
      ) : null}

      <div className="flex flex-wrap gap-2">
        {FILTERS.map((f) => (
          <button
            key={f.id}
            type="button"
            disabled={loading}
            onClick={() => onFilter(f.id)}
            className={
              filter === f.id ?
                "min-h-11 rounded-full bg-primary px-4 text-sm font-semibold text-white"
              : "min-h-11 rounded-full border border-neutral-200 bg-white px-4 text-sm font-semibold text-neutral-700"
            }
          >
            {f.label}
          </button>
        ))}
      </div>

      {empty ? (
        <p className="text-sm text-neutral-500">
          No orders match this filter yet.
        </p>
      ) : (
        groups.map((group) =>
          group.orders.length === 0 ? null : (
            <section key={group.bucket} className="flex flex-col gap-2">
              <h2 className="text-xs font-bold tracking-wide text-neutral-500">
                {group.bucketLabel.toUpperCase()}
              </h2>
              <div className="flex flex-col gap-2">
                {group.orders.map((order) => (
                  <OrderRow key={order.ref} order={order} />
                ))}
              </div>
            </section>
          ),
        )
      )}
    </div>
  );
}
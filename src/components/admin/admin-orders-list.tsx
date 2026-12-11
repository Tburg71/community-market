import Link from "next/link";

import type { AdminOrderListRow } from "@/lib/admin/override/queries";

export function AdminOrdersList({ orders }: { orders: AdminOrderListRow[] }) {
  if (orders.length === 0) {
    return (
      <p className="rounded-lg border border-dashed border-neutral-200 bg-white px-4 py-6 text-sm text-neutral-700">
        No orders yet.
      </p>
    );
  }

  return (
    <ul className="space-y-3">
      {orders.map((order) => (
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
  );
}
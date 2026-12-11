"use client";

import type { AdminOrderDetailDto } from "@/lib/admin/override/admin-order-detail";
import { formatTimelineWhen } from "@/lib/order/order-member-display";

import { AdminReasonAction } from "./admin-reason-action";

export function AdminOrderDetailView({ order }: { order: AdminOrderDetailDto }) {
  return (
    <div className="space-y-6">
      <section className="rounded-lg border border-neutral-200 bg-white p-4 shadow-sm">
        <h2 className="text-xs font-semibold uppercase tracking-wide text-neutral-500">
          Summary
        </h2>
        <p className="mt-2 text-sm text-neutral-800">{order.statusLabel}</p>
        <p className="text-sm text-neutral-700">
          Buyer: {order.memberName} ({order.memberEmail})
        </p>
        <p className="text-sm text-neutral-700">Producer: {order.producerName}</p>
        {order.items.length > 0 ? (
          <ul className="mt-3 space-y-2 border-t border-neutral-100 pt-3">
            {order.items.map((item) => (
              <li key={item.productId} className="text-sm text-neutral-800">
                <span className="font-medium text-neutral-900">{item.name}</span>
                <span className="text-neutral-700">
                  {" "}
                  · {item.quantity} × {item.sizeLine} · {item.linePriceLabel}
                </span>
              </li>
            ))}
          </ul>
        ) : (
          <p className="mt-2 text-sm text-neutral-600">{order.productName}</p>
        )}
        {order.fulfillmentMethod === "delivery" ? (
          <p className="mt-2 text-sm text-neutral-800">
            Delivery · buyer ZIP {order.buyerPostalCode ?? "not on file"}
          </p>
        ) : (
          <p className="mt-2 text-sm text-neutral-800">
            Pickup
            {order.pickupLabel ? ` · ${order.pickupLabel}` : ""}
            {order.pickupAddressLine ? ` · ${order.pickupAddressLine}` : ""}
          </p>
        )}
      </section>

      <section className="rounded-lg border border-neutral-200 bg-white p-4 shadow-sm">
        <h2 className="text-xs font-semibold uppercase tracking-wide text-neutral-500">
          Timeline
        </h2>
        <ul className="mt-3 space-y-2">
          {order.timeline.map((event) => (
            <li key={event.key} className="text-sm text-neutral-800">
              {event.label}
              {event.at ? ` · ${formatTimelineWhen(event.at)}` : ""}
            </li>
          ))}
        </ul>
      </section>

      <section className="rounded-lg border border-neutral-200 bg-white p-4 shadow-sm">
        <h2 className="text-xs font-semibold uppercase tracking-wide text-neutral-500">
          Trust ratings
        </h2>
        {order.trustRatings.length === 0 ? (
          <p className="mt-2 text-sm text-neutral-600">No ratings on this order.</p>
        ) : (
          <ul className="mt-3 space-y-3">
            {order.trustRatings.map((rating) => (
              <li
                key={rating.id}
                className="flex flex-wrap items-start justify-between gap-2 border-b border-neutral-100 pb-3 last:border-0"
              >
                <div>
                  <p className="text-sm font-medium text-neutral-900">
                    {rating.raterName} → {rating.rateeName} · {rating.score}/5
                  </p>
                  <p className="text-xs text-neutral-500">
                    Submitted {formatTimelineWhen(rating.submittedAt)}
                    {rating.voided ? " · voided" : ""}
                  </p>
                </div>
                {!rating.voided ? (
                  <AdminReasonAction
                    label="Void rating"
                    endpoint={`/api/admin/orders/${order.ref}/void-trust-ratings`}
                    payload={{ target: rating.id }}
                    variant="secondary"
                  />
                ) : null}
              </li>
            ))}
          </ul>
        )}
        {order.canVoidTrust ? (
          <div className="mt-4 border-t border-neutral-100 pt-4">
            <AdminReasonAction
              label="Void all ratings on this order"
              endpoint={`/api/admin/orders/${order.ref}/void-trust-ratings`}
              payload={{ target: "all" }}
            />
          </div>
        ) : null}
      </section>
    </div>
  );
}
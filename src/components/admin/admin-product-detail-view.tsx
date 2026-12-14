"use client";

import Link from "next/link";

import type { AdminProductDetail } from "@/lib/admin/override/admin-product-detail";

import { AdminProductMediaThumbnail } from "./admin-media-thumbnail";
import { AdminReasonAction } from "./admin-reason-action";

function formatPrice(cents: number | null): string {
  if (cents == null) return "Trade";
  return `$${(cents / 100).toFixed(2)}`;
}

export function AdminProductDetailView({ product }: { product: AdminProductDetail }) {
  const priceLine = [
    formatPrice(product.channels.buyNow.priceCents),
    product.channels.trade.enabled ? "Accept trade" : null,
    product.channels.auction.enabled ? "Bid enabled" : null,
  ]
    .filter(Boolean)
    .join(" · ");

  return (
    <div className="space-y-6">
      {product.status === "paused" ? (
        <p className="rounded-md border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-950">
          This product is paused. Buyers cannot place new orders until it is
          unpaused.
        </p>
      ) : null}

      <section className="rounded-lg border border-neutral-200 bg-white p-4 shadow-sm">
        <h2 className="text-xs font-semibold uppercase tracking-wide text-neutral-500">
          Producer
        </h2>
        <p className="mt-1 text-sm font-medium text-neutral-900">
          <Link
            href={`/admin/users/${product.producerId}`}
            className="text-primary underline-offset-2 hover:underline"
          >
            {product.producerName}
          </Link>
        </p>
        <dl className="mt-4 grid gap-3 text-sm sm:grid-cols-2">
          <div>
            <dt className="text-neutral-500">Grouping</dt>
            <dd className="font-medium capitalize text-neutral-900">
              {product.grouping}
            </dd>
          </div>
          <div>
            <dt className="text-neutral-500">Status</dt>
            <dd className="font-medium capitalize text-neutral-900">
              {product.status}
            </dd>
          </div>
          <div>
            <dt className="text-neutral-500">Size</dt>
            <dd className="font-medium text-neutral-900">
              {product.sizeValue} {product.sizeUnit}
            </dd>
          </div>
          <div>
            <dt className="text-neutral-500">Channels</dt>
            <dd className="font-medium text-neutral-900">{priceLine || "—"}</dd>
          </div>
          <div>
            <dt className="text-neutral-500">Active batches</dt>
            <dd className="font-medium text-neutral-900">
              {product.activeBatchCount}
            </dd>
          </div>
          <div>
            <dt className="text-neutral-500">Delivery</dt>
            <dd className="font-medium text-neutral-900">
              {product.deliveryAvailable ? "Available" : "Pickup only"}
            </dd>
          </div>
        </dl>
        {product.description ? (
          <div className="mt-4 border-t border-neutral-100 pt-4">
            <h3 className="text-xs font-semibold uppercase tracking-wide text-neutral-500">
              Description
            </h3>
            <p className="mt-2 whitespace-pre-wrap text-sm text-neutral-800">
              {product.description}
            </p>
          </div>
        ) : null}
      </section>

      <section className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-xs font-semibold uppercase tracking-wide text-neutral-500">
            Media
          </h2>
          <Link href="/admin/media" className="min-h-11 text-sm font-semibold text-primary">
            All media
          </Link>
        </div>
        {product.media.length === 0 ? (
          <p className="text-sm text-neutral-600">No media on this product.</p>
        ) : (
          <ul className="space-y-3">
            {product.media.map((item) => (
              <li
                key={item.id}
                className="flex flex-wrap items-start gap-3 rounded-lg border border-neutral-200 bg-white p-4 shadow-sm"
              >
                <AdminProductMediaThumbnail
                  kind={item.kind}
                  url={item.url}
                  posterUrl={item.posterUrl}
                  alt={`${product.name} ${item.kind}`}
                  className="h-24 w-24 rounded-md object-cover"
                />
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-medium capitalize text-neutral-900">
                    {item.kind}
                  </p>
                  <p className="text-xs text-neutral-500">Position {item.position}</p>
                </div>
                <AdminReasonAction
                  label="Remove media"
                  endpoint={`/api/admin/media/product/${item.id}/remove`}
                />
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="space-y-3 rounded-lg border border-neutral-200 bg-white p-4 shadow-sm">
        <h2 className="text-xs font-semibold uppercase tracking-wide text-neutral-500">
          Admin actions
        </h2>
        <div className="flex flex-col gap-3">
          {product.status === "active" ? (
            <AdminReasonAction
              label="Pause product"
              variant="secondary"
              endpoint={`/api/admin/products/${product.id}/status`}
              payload={{ status: "paused" }}
            />
          ) : null}
          {product.status === "paused" ? (
            <AdminReasonAction
              label="Unpause product"
              variant="secondary"
              endpoint={`/api/admin/products/${product.id}/status`}
              payload={{ status: "active" }}
            />
          ) : null}
          {product.status === "draft" ? (
            <p className="text-sm text-neutral-600">
              Draft products are producer-owned until published. Pause and unpause
              apply after the product is active.
            </p>
          ) : null}
          <AdminReasonAction
            label="Remove product"
            endpoint={`/api/admin/products/${product.id}/remove`}
            disabled={!product.canDelete}
            disabledReason="Cancel active batches before removing this product."
            redirectOnSuccess="/admin/products"
          />
        </div>
      </section>
    </div>
  );
}
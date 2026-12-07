"use client";

import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useState } from "react";

import { ProducerLine } from "@/components/member/producer-line";
import { isBatchAcceptingOrders } from "@/lib/batch/order-acceptance";
import type { ProductDetailDto } from "@/lib/member/product-detail-service";
import type { ProductDetailBatch } from "@/lib/member/product-detail-service";
import {
  formatPrice,
  formatSizeLine,
} from "@/lib/member/product-detail-service";
import { PRODUCT_DETAIL_ACTIVE_BID_HINT } from "@/lib/order/types";

function formatPickupTime(start: string | null, end: string | null): string {
  if (!start) return "";
  const s = new Date(start);
  const fmt: Intl.DateTimeFormatOptions = {
    hour: "numeric",
    minute: "2-digit",
  };
  const startLabel = new Intl.DateTimeFormat("en-US", fmt).format(s);
  if (!end) return startLabel;
  const endLabel = new Intl.DateTimeFormat("en-US", fmt).format(new Date(end));
  return `${startLabel}–${endLabel}`;
}

function isBatchBuyable(batch: ProductDetailBatch): boolean {
  return (
    isBatchAcceptingOrders({
      status: batch.status,
      paused: false,
      closeAt: new Date(batch.closeAt),
    }) &&
    !batch.soldOut &&
    !batch.hasActiveBid
  );
}

function defaultBuyableBatchId(
  batches: ProductDetailDto["batches"],
): string | null {
  const candidate = batches.find((b) => isBatchBuyable(b));
  return candidate?.id ?? null;
}

export function ProductDetailView({ productId }: { productId: string }) {
  const router = useRouter();
  const [detail, setDetail] = useState<ProductDetailDto | null>(null);
  const [selectedBatchId, setSelectedBatchId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [expandedBatches, setExpandedBatches] = useState(false);
  const [carouselIndex, setCarouselIndex] = useState(0);
  const [notifyPending, setNotifyPending] = useState(false);
  const [subscribed, setSubscribed] = useState(false);

  const load = useCallback(async () => {
    const res = await fetch(`/api/member/products/${productId}`);
    if (!res.ok) throw new Error("not found");
    return (await res.json()) as ProductDetailDto;
  }, [productId]);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const data = await load();
        if (cancelled) return;
        setDetail(data);
        setSubscribed(data.subscribed);
        setSelectedBatchId(defaultBuyableBatchId(data.batches));
        setLoading(false);
      } catch {
        if (!cancelled) {
          setError("Product not found.");
          setLoading(false);
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [load]);

  const media = useMemo(() => detail?.media ?? [], [detail]);

  const batchSlice = useMemo(() => {
    if (!detail) return [];
    if (expandedBatches) return detail.batches;
    return detail.batches.slice(0, 5);
  }, [detail, expandedBatches]);

  const notifyMe = async () => {
    setNotifyPending(true);
    try {
      const res = await fetch("/api/member/product-subscriptions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ productId }),
      });
      if (res.ok) setSubscribed(true);
    } finally {
      setNotifyPending(false);
    }
  };

  if (loading) {
    return (
      <p className="px-4 py-6 text-sm text-neutral-700" role="status">
        Loading…
      </p>
    );
  }

  if (error || !detail) {
    return <p className="px-4 py-6 text-sm text-danger">{error}</p>;
  }

  const { product } = detail;
  const sizeLine = formatSizeLine(
    product.sizeValue,
    product.sizeUnit,
    product.sizeUnitNote,
  );
  const priceLine = formatPrice(product.priceCents);
  const hasOpenBatches = detail.batches.some(
    (b) => b.acceptingOrders || b.status === "scheduled",
  );
  const showExpand = detail.batches.length > 5;

  const selectedBatch = detail.batches.find((b) => b.id === selectedBatchId);
  const priceCents = product.priceCents;
  const batchAvailable =
    selectedBatch != null && isBatchBuyable(selectedBatch);
  const canBuyNow = batchAvailable && priceCents != null;
  const canTrade = batchAvailable && product.acceptTrade;
  const blockedByActiveBid = selectedBatch?.hasActiveBid === true;

  const buyNowLabel = selectedBatch
    ? `Buy now — ${selectedBatch.pickupLabel} · ${formatPrice(priceCents)}`
    : `Buy now — ${formatPrice(priceCents)}`;

  const tradeLabel = selectedBatch
    ? `Trade — ${selectedBatch.pickupLabel}`
    : "Trade";

  return (
    <div className="flex flex-col gap-6 px-4 py-4 pb-[calc(4rem+4.5rem+env(safe-area-inset-bottom,0px))]">
      <section className="flex flex-col gap-2">
        {media.length > 0 ? (
          <div className="relative aspect-square w-full overflow-hidden rounded-md bg-neutral-100">
            {media[carouselIndex]?.kind === "video" ? (
              <a
                href={media[carouselIndex]?.url}
                target="_blank"
                rel="noreferrer"
                className="relative block h-full w-full"
              >
                {media[carouselIndex]?.posterUrl ? (
                  <Image
                    src={media[carouselIndex]!.posterUrl!}
                    alt=""
                    fill
                    className="object-cover"
                    unoptimized
                  />
                ) : (
                  <span className="flex h-full items-center justify-center text-sm font-semibold text-primary">
                    Play video
                  </span>
                )}
              </a>
            ) : (
              <Image
                src={media[carouselIndex]?.url ?? product.thumbnailUrl ?? ""}
                alt=""
                fill
                className="object-cover"
                unoptimized
              />
            )}
          </div>
        ) : (
          <div className="flex aspect-square items-center justify-center rounded-md bg-neutral-100 text-sm text-neutral-500">
            No media yet
          </div>
        )}
        {media.length > 1 ? (
          <div className="flex justify-center gap-2">
            {media.map((_, idx) => (
              <button
                key={idx}
                type="button"
                aria-label={`Slide ${idx + 1}`}
                onClick={() => setCarouselIndex(idx)}
                className={`h-2 w-2 rounded-full ${
                  idx === carouselIndex ? "bg-primary" : "bg-neutral-300"
                }`}
              />
            ))}
          </div>
        ) : null}
      </section>

      <section className="flex flex-col gap-2">
        <h1 className="text-xl font-semibold text-neutral-900">{product.name}</h1>
        <ProducerLine
          displayName={product.producer.displayName}
          trustBadgeTier={product.producer.trustBadgeTier}
          logoUrl={product.producer.logoUrl}
          profileSlug={product.producer.slug}
        />
        <p className="text-lg font-semibold text-neutral-900">
          {priceLine ? `${priceLine} / ${sizeLine.split(" ").slice(1).join(" ")}` : sizeLine}
        </p>
        {product.acceptTrade ? (
          <p className="text-sm font-medium text-neutral-700">Trade accepted</p>
        ) : null}
        {product.description ? (
          <p className="text-sm text-neutral-700 whitespace-pre-wrap">
            {product.description}
          </p>
        ) : null}
      </section>

      <section>
        <h2 className="text-xs font-bold tracking-wide text-neutral-500">
          PICKUP
        </h2>
        <p className="mt-1 text-sm text-neutral-900">
          {product.producer.city && product.producer.postalCode
            ? `${product.producer.city}, ${product.producer.postalCode}`
            : "Pickup location shared at checkout"}
        </p>
      </section>

      <section>
        <h2 className="text-xs font-bold tracking-wide text-neutral-500">
          DELIVERY
        </h2>
        <p className="mt-1 text-sm text-neutral-900">
          {detail.deliveryLines.primary}
        </p>
        {detail.deliveryLines.showUpdateZip ? (
          <Link
            href="/settings/profile"
            className="mt-2 inline-flex min-h-11 items-center text-sm font-semibold text-primary"
          >
            Update ZIP
          </Link>
        ) : null}
      </section>

      <section>
        <h2 className="text-xs font-bold tracking-wide text-neutral-500">
          AVAILABLE DATES
        </h2>
        {!hasOpenBatches && detail.batches.length === 0 ? (
          <div className="mt-2 rounded-md border border-neutral-200 bg-white p-3 text-sm text-neutral-700">
            <p>No batches open right now.</p>
            <button
              type="button"
              disabled={notifyPending || subscribed}
              onClick={() => void notifyMe()}
              className="mt-2 min-h-11 font-semibold text-primary disabled:opacity-50"
            >
              {subscribed ? "You’ll be notified" : "Notify me when available"}
            </button>
          </div>
        ) : (
          <ul className="mt-2 flex flex-col gap-2">
            {batchSlice.map((batch) => (
              <li
                key={batch.id}
                className={`rounded-md border bg-white p-3 text-sm ${
                  batch.id === selectedBatchId
                    ? "border-primary ring-1 ring-primary"
                    : "border-neutral-200"
                }`}
              >
                <button
                  type="button"
                  className="w-full text-left"
                  onClick={() => setSelectedBatchId(batch.id)}
                >
                <div className="flex items-start justify-between gap-2">
                  <span className="font-semibold text-neutral-900">
                    {batch.pickupLabel}
                  </span>
                  <span className="text-neutral-700">
                    {batch.orderingClosed
                      ? "Ordering closed"
                      : batch.soldOut
                        ? "Sold out"
                        : batch.mode === "made_to_order"
                          ? "Open"
                          : `${batch.availableQuantity ?? 0} available`}
                  </span>
                </div>
                <p className="mt-1 text-neutral-700">
                  {formatPickupTime(batch.pickupStart, batch.pickupEnd)} ·{" "}
                  {batch.locationLabel}
                </p>
                {batch.hasActiveBid ? (
                  <p className="mt-2 text-xs font-semibold text-neutral-600">
                    {PRODUCT_DETAIL_ACTIVE_BID_HINT}
                  </p>
                ) : null}
                {batch.orderingClosed ? (
                  <p className="mt-2 text-xs font-semibold text-neutral-600">
                    Ordering has closed for this date.
                  </p>
                ) : null}
                {batch.soldOut ? (
                  <p className="mt-2 text-xs font-semibold text-primary">
                    Queue for next batch — coming in a later task
                  </p>
                ) : null}
                </button>
              </li>
            ))}
          </ul>
        )}
        {showExpand ? (
          <button
            type="button"
            className="mt-2 min-h-11 text-sm font-semibold text-primary"
            onClick={() => setExpandedBatches((v) => !v)}
          >
            {expandedBatches
              ? "Show fewer"
              : `Show all ${detail.batches.length} dates`}
          </button>
        ) : null}
        <button
          type="button"
          disabled={notifyPending || subscribed}
          onClick={() => void notifyMe()}
          className="mt-3 min-h-11 text-sm font-semibold text-primary disabled:opacity-50"
        >
          {subscribed
            ? "Notify me — subscribed"
            : "No date works? Notify me instead"}
        </button>
      </section>

      <section>
        <h2 className="text-xs font-bold tracking-wide text-neutral-500">
          ABOUT THIS PRODUCER
        </h2>
        {product.producer.slug ? (
          <Link
            href={`/producers/${product.producer.slug}`}
            className="mt-1 inline-flex min-h-11 items-center text-sm font-semibold text-primary"
          >
            {product.producer.displayName}
          </Link>
        ) : (
          <p className="mt-1 text-sm font-semibold text-neutral-900">
            {product.producer.displayName}
          </p>
        )}
        {detail.producerTagline ? (
          <p className="mt-1 text-sm text-neutral-700">{detail.producerTagline}</p>
        ) : null}
        {detail.producerSkills.length > 0 ? (
          <p className="mt-2 text-sm text-neutral-700">
            Looking for: {detail.producerSkills.join(", ")}
          </p>
        ) : (
          <p className="mt-2 text-sm text-neutral-500">No skills listed yet.</p>
        )}
        <Link
          href="/skills"
          className="mt-2 inline-flex min-h-11 items-center text-sm font-semibold text-primary"
        >
          See all skills wanted
        </Link>
      </section>

      <div
        className="fixed inset-x-0 bottom-16 z-30 mx-auto max-w-lg border-t border-neutral-200 bg-white px-4 py-3 shadow-[var(--shadow-sticky)]"
        aria-live="polite"
      >
        {blockedByActiveBid ? (
          <p className="mb-2 text-center text-xs font-medium text-neutral-600">
            {PRODUCT_DETAIL_ACTIVE_BID_HINT}
          </p>
        ) : null}
        <div className="flex flex-col gap-2">
          {priceCents != null ? (
            <button
              type="button"
              disabled={!canBuyNow}
              onClick={() => {
                if (!selectedBatchId) return;
                router.push(
                  `/checkout?productId=${encodeURIComponent(productId)}&batchId=${encodeURIComponent(selectedBatchId)}`,
                );
              }}
              className="flex h-12 w-full items-center justify-center rounded-md bg-primary text-sm font-semibold text-white disabled:opacity-50"
            >
              {canBuyNow
                ? buyNowLabel
                : blockedByActiveBid
                  ? "Buy now unavailable — bid in progress"
                  : "Select an open date to buy"}
            </button>
          ) : !product.acceptTrade ? (
            <p className="text-center text-sm text-neutral-700">
              Buy now is not available for this product.
            </p>
          ) : null}
          {product.acceptTrade ? (
            <button
              type="button"
              disabled={!canTrade}
              onClick={() => {
                if (!selectedBatchId) return;
                router.push(
                  `/checkout?productId=${encodeURIComponent(productId)}&batchId=${encodeURIComponent(selectedBatchId)}&saleChannel=trade`,
                );
              }}
              className="flex h-12 w-full items-center justify-center rounded-md border border-primary bg-white text-sm font-semibold text-primary disabled:opacity-50"
            >
              {canTrade
                ? tradeLabel
                : blockedByActiveBid
                  ? "Trade unavailable — bid in progress"
                  : "Select an open date to trade"}
            </button>
          ) : null}
        </div>
      </div>
    </div>
  );
}
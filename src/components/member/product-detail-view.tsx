"use client";

import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useState } from "react";

import { JoinQueuePanel } from "@/components/member/join-queue-panel";
import { ProducerLine } from "@/components/member/producer-line";
import {
  MemberStickyCtaBar,
  memberStickyCtaContentPaddingStyle,
  memberStickyCtaStackHeightRem,
} from "@/components/layout/member-sticky-cta-bar";
import { ProductDetailLoadingSkeleton } from "@/components/ui/page-loading-skeleton";
import { isBatchAcceptingOrders } from "@/lib/batch/order-acceptance";
import type {
  ProductDetailBatch,
  ProductDetailDto,
  ProductDetailMtoOffering,
  ProductDetailOpenAuction,
} from "@/lib/member/product-detail-service";
import {
  formatPrice,
  formatSizeLine,
} from "@/lib/member/product-detail-service";
import { formatBidMoney } from "@/lib/bid/types";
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

function defaultBuyableMtoOfferingId(
  offerings: ProductDetailMtoOffering[],
): string | null {
  const candidate = offerings.find((o) => isMtoOfferingBuyable(o));
  return candidate?.id ?? offerings[0]?.id ?? null;
}

function isMtoOfferingBuyable(offering: ProductDetailMtoOffering): boolean {
  return (
    offering.acceptingOrders && !offering.soldOut && !offering.orderingClosed
  );
}

function formatLocalPickupDate(dateStr: string): string {
  return new Intl.DateTimeFormat("en-US", {
    weekday: "short",
    month: "short",
    day: "numeric",
  }).format(new Date(`${dateStr}T12:00:00.000Z`));
}

function formatAuctionCountdown(endsAt: string): string | null {
  const endMs = new Date(endsAt).getTime();
  const remaining = endMs - Date.now();
  if (remaining <= 0) {
    return "Auction ended";
  }
  const totalMinutes = Math.floor(remaining / 60_000);
  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;
  if (hours > 0) {
    return `Ends in ${hours}h ${minutes}m`;
  }
  if (minutes > 0) {
    return `Ends in ${minutes}m`;
  }
  return "Ends soon";
}

function BatchOpenAuctionPanel({
  auction,
  canBid,
  expanded,
  onToggleExpand,
  onPlaced,
}: {
  auction: ProductDetailOpenAuction;
  canBid: boolean;
  expanded: boolean;
  onToggleExpand: () => void;
  onPlaced: (bidRef: string) => void;
}) {
  const [amountInput, setAmountInput] = useState("");
  const [placing, setPlacing] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [countdown, setCountdown] = useState<string | null>(null);

  const defaultAmount = useMemo(
    () => (auction.minimumBidCents / 100).toFixed(2),
    [auction.minimumBidCents],
  );

  useEffect(() => {
    const tick = () => setCountdown(formatAuctionCountdown(auction.endsAt));
    tick();
    const id = window.setInterval(tick, 30_000);
    return () => window.clearInterval(id);
  }, [auction.endsAt]);

  useEffect(() => {
    if (expanded && amountInput === "") {
      setAmountInput(defaultAmount);
    }
  }, [expanded, defaultAmount, amountInput]);

  async function onSubmit(event: React.FormEvent) {
    event.preventDefault();
    event.stopPropagation();
    setPlacing(true);
    setFormError(null);

    const parsed = Number.parseFloat(amountInput.replace(/,/g, ""));
    if (!Number.isFinite(parsed) || parsed <= 0) {
      setFormError("Enter a valid amount.");
      setPlacing(false);
      return;
    }
    const amountCents = Math.round(parsed * 100);

    const res = await fetch("/api/bids", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        auctionId: auction.auctionId,
        amountCents,
      }),
    });

    const payload = (await res.json()) as {
      error?: string;
      bid?: { ref: string };
    };

    if (!res.ok) {
      setFormError(payload.error ?? "Could not place bid.");
      setPlacing(false);
      return;
    }

    const bidRef = payload.bid?.ref;
    if (bidRef) {
      onPlaced(bidRef);
    }
    setPlacing(false);
  }

  const highLine =
    auction.currentHighCents != null
      ? `Current high: ${formatBidMoney(auction.currentHighCents)}`
      : "No bids yet";

  return (
    <div className="mt-3 border-t border-neutral-100 pt-3">
      <div className="flex flex-wrap items-center gap-2">
        <span className="inline-flex rounded-full bg-secondary/15 px-2 py-0.5 text-xs font-semibold text-secondary">
          Bid live
        </span>
        {countdown && countdown !== "Auction ended" ? (
          <span className="text-xs text-neutral-600">{countdown}</span>
        ) : null}
      </div>
      <p className="mt-2 text-xs text-neutral-700">{highLine}</p>
      <p className="mt-1 text-xs font-semibold text-neutral-800">
        Minimum bid: {formatBidMoney(auction.minimumBidCents)}
      </p>
      {auction.memberHasActiveBid && auction.memberBidRef ? (
        <Link
          href={`/bid/${auction.memberBidRef}`}
          className="mt-3 inline-flex min-h-11 items-center text-sm font-semibold text-primary"
          onClick={(event) => event.stopPropagation()}
        >
          View bid
        </Link>
      ) : canBid ? (
        expanded ? (
          <form
            className="mt-3 flex flex-col gap-2"
            onSubmit={(event) => void onSubmit(event)}
            onClick={(event) => event.stopPropagation()}
          >
            <label className="text-xs font-semibold text-neutral-700">
              Your bid
              <input
                type="text"
                inputMode="decimal"
                value={amountInput}
                onChange={(event) => setAmountInput(event.target.value)}
                className="mt-1 flex h-11 w-full rounded-md border border-neutral-300 px-3 text-sm text-neutral-900"
                aria-label="Bid amount in dollars"
              />
            </label>
            {formError ? (
              <p className="text-xs font-medium text-danger">{formError}</p>
            ) : null}
            <button
              type="submit"
              disabled={placing}
              className="flex h-11 items-center justify-center rounded-md bg-primary text-sm font-semibold text-white disabled:opacity-50"
            >
              {placing ? "Placing…" : "Place bid"}
            </button>
          </form>
        ) : (
          <button
            type="button"
            className="mt-3 min-h-11 text-sm font-semibold text-primary"
            onClick={(event) => {
              event.stopPropagation();
              onToggleExpand();
            }}
          >
            Place bid
          </button>
        )
      ) : (
        <p className="mt-2 text-xs text-neutral-600">
          You cannot bid on your own product.
        </p>
      )}
    </div>
  );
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
  const [expandedBidBatchId, setExpandedBidBatchId] = useState<string | null>(
    null,
  );
  const [buyMode, setBuyMode] = useState<"mto" | "batch">("batch");
  const [selectedMtoOfferingId, setSelectedMtoOfferingId] = useState<
    string | null
  >(null);
  const [mtoEarliestPickup, setMtoEarliestPickup] = useState<string | null>(
    null,
  );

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
        const defaultBatchId = defaultBuyableBatchId(data.batches);
        setSelectedBatchId(defaultBatchId);
        const mtoDefaults = data.mtoOfferings ?? [];
        setSelectedMtoOfferingId(defaultBuyableMtoOfferingId(mtoDefaults));
        if (mtoDefaults.some((o) => isMtoOfferingBuyable(o))) {
          setBuyMode("mto");
        } else {
          setBuyMode("batch");
        }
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

  useEffect(() => {
    const offerings = detail?.mtoOfferings ?? [];
    const offering =
      offerings.find((o) => o.id === selectedMtoOfferingId) ??
      detail?.mtoOffering ??
      null;
    if (!offering || !isMtoOfferingBuyable(offering)) {
      setMtoEarliestPickup(null);
      return;
    }
    let cancelled = false;
    (async () => {
      const res = await fetch(
        `/api/mto/eligible-pickup-dates?offeringBatchId=${encodeURIComponent(offering.id)}&quantity=1`,
      );
      if (!res.ok || cancelled) return;
      const payload = (await res.json()) as { defaultDate?: string | null };
      if (!cancelled) {
        setMtoEarliestPickup(payload.defaultDate ?? null);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [detail, selectedMtoOfferingId]);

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
    return <ProductDetailLoadingSkeleton />;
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
  const priceCents = product.priceCents;
  const mtoOfferings = detail.mtoOfferings ?? [];
  const activeMtoOffering =
    mtoOfferings.find((o) => o.id === selectedMtoOfferingId) ??
    detail.mtoOffering;
  const mtoBuyable =
    activeMtoOffering != null &&
    isMtoOfferingBuyable(activeMtoOffering) &&
    priceCents != null;

  const hasOpenBatches = detail.batches.some(
    (b) => b.acceptingOrders || b.status === "scheduled",
  );
  const hasOpenListing =
    hasOpenBatches || mtoOfferings.some((o) => o.acceptingOrders);
  const showExpand = detail.batches.length > 5;
  const pickupState =
    detail.batches[0]?.state ??
    activeMtoOffering?.state ??
    mtoOfferings[0]?.state ??
    "IL";

  const selectedBatch = detail.batches.find((b) => b.id === selectedBatchId);
  const batchAvailable =
    buyMode === "batch" &&
    selectedBatch != null &&
    isBatchBuyable(selectedBatch);
  const canBuyNow =
    priceCents != null && (mtoBuyable && buyMode === "mto" ? true : batchAvailable);
  const canTrade =
    product.acceptTrade &&
    (mtoBuyable && buyMode === "mto" ? true : batchAvailable);
  const blockedByActiveBid =
    buyMode === "batch" && selectedBatch?.hasActiveBid === true;
  const selectedOpenAuction = selectedBatch?.openAuction ?? null;

  const case3Selected = selectedBatch?.memberPicksHandoffDate === true;

  const buyNowLabel =
    buyMode === "mto" && activeMtoOffering
      ? mtoEarliestPickup
        ? `Buy now — earliest pickup ${formatLocalPickupDate(mtoEarliestPickup)} · ${formatPrice(priceCents)}`
        : `Buy now — made to order · ${formatPrice(priceCents)}`
      : case3Selected
        ? `Buy now — choose pickup date · ${formatPrice(priceCents)}`
        : selectedBatch
          ? `Buy now — ${selectedBatch.pickupLabel} · ${formatPrice(priceCents)}`
          : `Buy now — ${formatPrice(priceCents)}`;

  const tradeLabel =
    buyMode === "mto"
      ? "Trade — made to order"
      : selectedBatch
        ? `Trade — ${selectedBatch.pickupLabel}`
        : "Trade";

  const stickyCtaRowHeightsRem: number[] = [];
  if (priceCents != null) {
    stickyCtaRowHeightsRem.push(3);
  } else if (!product.acceptTrade) {
    stickyCtaRowHeightsRem.push(1.5);
  }
  if (product.acceptTrade) {
    stickyCtaRowHeightsRem.push(3);
  }
  if (
    selectedOpenAuction?.memberHasActiveBid &&
    selectedOpenAuction.memberBidRef
  ) {
    stickyCtaRowHeightsRem.push(3);
  } else if (selectedOpenAuction && detail.canBid) {
    stickyCtaRowHeightsRem.push(3);
  }

  const stickyStackRem = memberStickyCtaStackHeightRem(stickyCtaRowHeightsRem, {
    bannerRem: blockedByActiveBid ? 1.75 : 0,
  });
  const contentPaddingStyle = memberStickyCtaContentPaddingStyle(false, {
    stickyStackRem,
  });

  return (
    <div
      className="flex flex-col gap-6 px-4 py-4"
      style={contentPaddingStyle}
      data-member-sticky-cta-pad
    >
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
                alt={product.name}
                fill
                priority={carouselIndex === 0}
                sizes="(max-width: 512px) 100vw, 512px"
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
                aria-current={idx === carouselIndex ? "true" : undefined}
                onClick={() => setCarouselIndex(idx)}
                className="flex min-h-11 min-w-11 items-center justify-center"
              >
                <span
                  className={`block h-2 w-2 rounded-full ${
                    idx === carouselIndex ? "bg-primary" : "bg-neutral-300"
                  }`}
                  aria-hidden
                />
              </button>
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
        {detail.paymentAcceptsLine ? (
          <p className="text-sm font-medium text-neutral-700">
            {detail.paymentAcceptsLine}
          </p>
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

      {mtoOfferings.length > 0 ? (
        <section>
          <h2 className="text-xs font-bold tracking-wide text-neutral-500">
            MADE TO ORDER
          </h2>
          <ul className="mt-2 flex flex-col gap-2">
            {mtoOfferings.map((offering) => {
              const selected =
                buyMode === "mto" && offering.id === selectedMtoOfferingId;
              const showEarliest =
                selected &&
                mtoEarliestPickup &&
                isMtoOfferingBuyable(offering) &&
                priceCents != null;
              return (
                <li
                  key={offering.id}
                  className={`rounded-md border bg-white p-3 text-sm ${
                    selected
                      ? "border-primary ring-1 ring-primary"
                      : "border-neutral-200"
                  }`}
                >
                  <button
                    type="button"
                    className="w-full text-left"
                    onClick={() => {
                      setSelectedMtoOfferingId(offering.id);
                      setBuyMode("mto");
                    }}
                  >
                    <p className="font-semibold text-neutral-900">
                      Lead time: {offering.leadTimeDays} day
                      {offering.leadTimeDays === 1 ? "" : "s"}
                    </p>
                    <p className="mt-1 text-neutral-700">
                      {offering.locationLabel} · {offering.city},{" "}
                      {offering.postalCode}
                    </p>
                    {offering.availableQuantity != null ? (
                      <p className="mt-1 text-neutral-700">
                        {offering.soldOut
                          ? "Sold out"
                          : `${offering.availableQuantity} remaining`}
                      </p>
                    ) : null}
                    {showEarliest ? (
                      <p className="mt-2 text-xs font-medium text-neutral-600">
                        Earliest pickup{" "}
                        {formatLocalPickupDate(mtoEarliestPickup)}
                      </p>
                    ) : null}
                    {offering.orderingClosed ? (
                      <p className="mt-2 text-xs font-semibold text-neutral-600">
                        Ordering has closed for this offering.
                      </p>
                    ) : null}
                  </button>
                </li>
              );
            })}
          </ul>
        </section>
      ) : null}

      <section>
        <h2 className="text-xs font-bold tracking-wide text-neutral-500">
          {detail.batches.some((b) => b.memberPicksHandoffDate)
            ? "READY NOW"
            : "AVAILABLE DATES"}
        </h2>
        {!hasOpenListing &&
        detail.batches.length === 0 &&
        mtoOfferings.length === 0 ? (
          <div className="mt-2 rounded-md border border-neutral-200 bg-white p-3 text-sm text-neutral-700">
            <p>No batches open right now.</p>
            <h3 id="join-queue" className="sr-only">
              Join queue
            </h3>
            <JoinQueuePanel
              productId={productId}
              productName={product.name}
              batches={detail.batches}
              memberQueueEntry={detail.memberQueueEntry}
              canJoinQueue={detail.canJoinQueue}
              usState={pickupState}
            />
            <button
              type="button"
              disabled={notifyPending || subscribed}
              onClick={() => void notifyMe()}
              className="mt-2 min-h-11 font-semibold text-primary disabled:opacity-50"
            >
              {subscribed ? "You’ll be notified" : "Notify me when available"}
            </button>
          </div>
        ) : detail.batches.length === 0 ? (
          <p className="mt-2 text-sm text-neutral-700">
            No dated batches scheduled.
          </p>
        ) : (
          <ul className="mt-2 flex flex-col gap-2">
            {batchSlice.map((batch) => (
              <li
                key={batch.id}
                id={`batch-row-${batch.id}`}
                className={`rounded-md border bg-white p-3 text-sm ${
                  batch.memberPicksHandoffDate
                    ? "border-primary"
                    : batch.id === selectedBatchId
                      ? "border-primary ring-1 ring-primary"
                      : "border-neutral-200"
                }`}
              >
                {batch.memberPicksHandoffDate ? (
                  <div className="w-full text-left">
                    <div className="flex items-start justify-between gap-2">
                      <span className="font-semibold text-neutral-900">
                        {batch.availableQuantity ?? 0} available — on hand now
                      </span>
                      <span className="text-neutral-700">
                        {batch.orderingClosed
                          ? "Ordering closed"
                          : batch.soldOut
                            ? "Sold out"
                            : "Open"}
                      </span>
                    </div>
                    <p className="mt-1 text-neutral-700">
                      On hand now — choose your pickup day at checkout.
                    </p>
                    <p className="mt-1 text-neutral-600">{batch.locationLabel}</p>
                  </div>
                ) : (
                <button
                  type="button"
                  className="w-full text-left"
                  onClick={() => {
                    setSelectedBatchId(batch.id);
                    setBuyMode("batch");
                  }}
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
                </button>
                )}
                {batch.soldOut && detail.canJoinQueue ? (
                  <button
                    type="button"
                    className="mt-2 min-h-11 text-xs font-semibold text-primary"
                    onClick={() => {
                      document
                        .getElementById("join-queue")
                        ?.scrollIntoView({ behavior: "smooth", block: "center" });
                    }}
                  >
                    Queue for next batch
                  </button>
                ) : null}
                {batch.openAuction ? (
                  <BatchOpenAuctionPanel
                    auction={batch.openAuction}
                    canBid={detail.canBid}
                    expanded={expandedBidBatchId === batch.id}
                    onToggleExpand={() =>
                      setExpandedBidBatchId((current) =>
                        current === batch.id ? null : batch.id,
                      )
                    }
                    onPlaced={(bidRef) => {
                      router.push(`/bid/${bidRef}`);
                    }}
                  />
                ) : null}
              </li>
            ))}
          </ul>
        )}
        {detail.batches.length > 0 &&
        (detail.canJoinQueue || detail.memberQueueEntry) ? (
          <div id="join-queue" className="mt-3">
            <JoinQueuePanel
              productId={productId}
              productName={product.name}
              batches={detail.batches}
              memberQueueEntry={detail.memberQueueEntry}
              canJoinQueue={detail.canJoinQueue}
              usState={pickupState}
            />
          </div>
        ) : null}
        <div className="mt-3 flex flex-col gap-3">
          {showExpand ? (
            <button
              type="button"
              className="min-h-11 text-left text-sm font-semibold text-primary"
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
            className="min-h-11 text-left text-sm font-semibold text-primary disabled:opacity-50"
          >
            {subscribed
              ? "Notify me — subscribed"
              : "No date works? Notify me instead"}
          </button>
        </div>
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
          href={`/skills?producerId=${encodeURIComponent(product.producer.id)}`}
          className="mt-2 inline-flex min-h-11 items-center text-sm font-semibold text-primary"
        >
          See all skills wanted
        </Link>
      </section>

      <MemberStickyCtaBar>
        {blockedByActiveBid ? (
          <p className="mb-2 text-center text-xs font-medium text-neutral-600">
            {PRODUCT_DETAIL_ACTIVE_BID_HINT}
          </p>
        ) : null}
        <div className="flex flex-col gap-2" aria-live="polite">
          {priceCents != null ? (
            <button
              type="button"
              disabled={!canBuyNow}
              onClick={() => {
                const checkoutBatchId =
                  buyMode === "mto" && activeMtoOffering
                    ? activeMtoOffering.id
                    : selectedBatchId;
                if (!checkoutBatchId) return;
                router.push(
                  `/checkout?productId=${encodeURIComponent(productId)}&batchId=${encodeURIComponent(checkoutBatchId)}`,
                );
              }}
              className="flex h-12 w-full items-center justify-center rounded-md bg-primary text-sm font-semibold text-white disabled:opacity-50"
            >
              {canBuyNow
                ? buyNowLabel
                : blockedByActiveBid
                  ? "Buy now unavailable — bid in progress"
                  : mtoBuyable
                    ? "Select made to order or a date"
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
                const checkoutBatchId =
                  buyMode === "mto" && activeMtoOffering
                    ? activeMtoOffering.id
                    : selectedBatchId;
                if (!checkoutBatchId) return;
                router.push(
                  `/checkout?productId=${encodeURIComponent(productId)}&batchId=${encodeURIComponent(checkoutBatchId)}&saleChannel=trade`,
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
          {selectedOpenAuction?.memberHasActiveBid &&
          selectedOpenAuction.memberBidRef ? (
            <Link
              href={`/bid/${selectedOpenAuction.memberBidRef}`}
              className="flex h-12 w-full items-center justify-center rounded-md border border-neutral-300 bg-white text-sm font-semibold text-primary"
            >
              View bid
            </Link>
          ) : selectedOpenAuction && detail.canBid ? (
            <button
              type="button"
              className="flex h-12 w-full items-center justify-center rounded-md border border-neutral-300 bg-white text-sm font-semibold text-primary"
              onClick={() => {
                if (!selectedBatchId) return;
                setExpandedBidBatchId(selectedBatchId);
                document
                  .getElementById(`batch-row-${selectedBatchId}`)
                  ?.scrollIntoView({ behavior: "smooth", block: "center" });
              }}
            >
              Place bid on this date
            </button>
          ) : null}
        </div>
      </MemberStickyCtaBar>
    </div>
  );
}
"use client";

import Image from "next/image";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import { MtoPickupDatePicker } from "@/components/member/mto-pickup-date-picker";
import {
  MemberStickyCtaBar,
  memberStickyCtaContentPaddingStyle,
  useMemberStickyCtaErrorScroll,
} from "@/components/layout/member-sticky-cta-bar";
import type { CheckoutContextDto } from "@/lib/order/checkout-context";
import { formatPrice } from "@/lib/order/checkout-context";
import {
  MEMBER_NOTE_CHECKOUT_PLACEHOLDER,
  MEMBER_NOTE_MAX_LENGTH,
} from "@/lib/order/types";

function formatPickupTime(start: string | null, end: string | null): string {
  if (!start) return "";
  const fmt: Intl.DateTimeFormatOptions = {
    hour: "numeric",
    minute: "2-digit",
  };
  const startLabel = new Intl.DateTimeFormat("en-US", fmt).format(new Date(start));
  if (!end) return startLabel;
  const endLabel = new Intl.DateTimeFormat("en-US", fmt).format(new Date(end));
  return `${startLabel}–${endLabel}`;
}

function formatDeliveryFeeLabel(feeCents: number | null): string {
  if (feeCents === null || feeCents === 0) return "Delivery — Free";
  return `Delivery — ${formatPrice(feeCents)}`;
}

type Fulfillment = "pickup" | "delivery";
type Payment = "cash" | "trade" | "either";

export function CheckoutForm({
  productId,
  batchId,
  saleChannel = "buy_now",
}: {
  productId: string;
  batchId: string;
  saleChannel?: "buy_now" | "trade";
}) {
  const isTradeCheckout = saleChannel === "trade";
  const router = useRouter();
  const [checkout, setCheckout] = useState<CheckoutContextDto | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [quantity, setQuantity] = useState(1);
  const [fulfillment, setFulfillment] = useState<Fulfillment>("pickup");
  const [payment, setPayment] = useState<Payment>("cash");
  const [note, setNote] = useState("");
  const [noteError, setNoteError] = useState<string | null>(null);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [pickupLocalDate, setPickupLocalDate] = useState<string | null>(null);
  const noteErrorRef = useRef<HTMLParagraphElement>(null);
  useMemberStickyCtaErrorScroll(noteError, noteErrorRef);

  const load = useCallback(async () => {
    const channelQuery =
      saleChannel === "trade"
        ? `&saleChannel=${encodeURIComponent(saleChannel)}`
        : "";
    const res = await fetch(
      `/api/orders/checkout?productId=${encodeURIComponent(productId)}&batchId=${encodeURIComponent(batchId)}${channelQuery}`,
    );
    if (!res.ok) throw new Error("not found");
    const data = (await res.json()) as { checkout: CheckoutContextDto };
    return data.checkout;
  }, [productId, batchId, saleChannel]);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const ctx = await load();
        if (cancelled) return;
        setCheckout(ctx);
        const firstPayment = isTradeCheckout
          ? "trade"
          : (ctx.paymentOptions[0] ?? "cash");
        setPayment(firstPayment);
        setLoading(false);
      } catch {
        if (!cancelled) {
          setError("This checkout link is no longer valid.");
          setLoading(false);
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [isTradeCheckout, load]);

  const deliveryEligible = checkout?.deliveryEligibility.kind === "eligible";
  const memberZip =
    checkout?.deliveryEligibility.kind === "eligible"
      ? checkout.deliveryEligibility.memberZip
      : checkout?.deliveryEligibility.kind === "zip_not_eligible"
        ? checkout.deliveryEligibility.memberZip
        : null;

  const maxQty = useMemo(() => {
    if (!checkout) return 1;
    const max = checkout.batch.maxQuantity;
    return max == null ? 99 : Math.max(1, max);
  }, [checkout]);

  useEffect(() => {
    setQuantity((q) => Math.min(q, maxQty));
  }, [maxQty]);

  const unitPrice = checkout?.product.priceCents ?? 0;
  const lineTotal = checkout ? unitPrice * quantity : 0;
  const deliveryFee =
    fulfillment === "delivery" && checkout
      ? (checkout.deliveryFeeCents ?? 0)
      : 0;
  const orderTotal = lineTotal + deliveryFee;

  const pickupSummaryLabel = useMemo(() => {
    if ((checkout?.isMtoOffering || checkout?.isCase3ReadyNow) && pickupLocalDate) {
      const d = new Date(`${pickupLocalDate}T12:00:00.000Z`);
      return new Intl.DateTimeFormat("en-US", {
        weekday: "short",
        month: "short",
        day: "numeric",
      }).format(d);
    }
    return checkout?.batch.pickupLabel ?? "";
  }, [checkout, pickupLocalDate]);

  const totalSummary = useMemo(() => {
    if (isTradeCheckout) {
      if (fulfillment === "delivery" && deliveryFee > 0) {
        return `Trade offer · ${formatPrice(deliveryFee)} delivery fee at handoff`;
      }
      return "Trade offer — price agreed offline";
    }
    if (fulfillment === "delivery" && deliveryFee > 0) {
      return `${formatPrice(lineTotal)} + ${formatPrice(deliveryFee)} delivery = ${formatPrice(orderTotal)}`;
    }
    if (fulfillment === "delivery" && deliveryFee === 0) {
      return `${formatPrice(lineTotal)} (free delivery)`;
    }
    return formatPrice(lineTotal);
  }, [deliveryFee, fulfillment, isTradeCheckout, lineTotal, orderTotal]);

  const placeOrder = async () => {
    if (!checkout) return;
    setNoteError(null);
    setSubmitError(null);

    if (payment === "trade" && !isTradeCheckout && !note.trim()) {
      setNoteError("For trades, describe what you're offering.");
      return;
    }

    if (
      (checkout.isMtoOffering || checkout.isCase3ReadyNow) &&
      !pickupLocalDate
    ) {
      setSubmitError("Pick a pickup date to place this order.");
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch("/api/orders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          batchId,
          productId,
          offeringBatchId: checkout.offeringBatchId ?? undefined,
          pickupLocalDate:
            checkout.isMtoOffering || checkout.isCase3ReadyNow
              ? pickupLocalDate
              : undefined,
          quantity,
          fulfillmentMethod: fulfillment,
          paymentPreference: payment,
          memberNote: note.trim() || null,
          saleChannel: isTradeCheckout ? "trade" : "buy_now",
        }),
      });
      const payload = (await res.json()) as {
        error?: string;
        ref?: string;
        details?: { memberNote?: string };
      };
      if (!res.ok) {
        if (payload.details?.memberNote) {
          setNoteError(payload.details.memberNote);
        }
        setSubmitError(payload.error ?? "Could not place order. Try again.");
        return;
      }
      if (payload.ref) {
        router.push(`/order/${payload.ref}/confirmed`);
      }
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <p className="px-4 py-6 text-sm text-neutral-700" role="status">
        Loading checkout…
      </p>
    );
  }

  if (error || !checkout) {
    return <p className="px-4 py-6 text-sm text-danger">{error}</p>;
  }

  if (checkout.batch.soldOut) {
    return (
      <p className="px-4 py-6 text-sm text-danger">
        This batch is sold out. Choose another date on the product page.
      </p>
    );
  }

  if (checkout.batch.status !== "open") {
    return (
      <p className="px-4 py-6 text-sm text-danger">
        This batch is not open for orders yet.
      </p>
    );
  }

  if (checkout.batch.hasActiveBid) {
    return (
      <p className="px-4 py-6 text-sm text-danger">
        A bid is in progress for this batch. Choose another date or place a bid
        when bidding is available.
      </p>
    );
  }

  const showTradeNoteHelper = isTradeCheckout || payment === "trade";
  const linePrice =
    checkout.product.priceCents != null
      ? formatPrice(checkout.product.priceCents)
      : "Trade";

  return (
    <div
      className="flex flex-col gap-6 px-4 py-4"
      style={memberStickyCtaContentPaddingStyle(Boolean(submitError))}
    >
      <section className="flex flex-col gap-2">
        <h2 className="text-xs font-bold tracking-wide text-neutral-500">
          ORDER SUMMARY
        </h2>
        <div className="flex gap-3 rounded-md border border-neutral-200 bg-white p-3">
          {checkout.product.thumbnailUrl ? (
            <Image
              src={checkout.product.thumbnailUrl}
              alt=""
              width={64}
              height={64}
              className="h-16 w-16 shrink-0 rounded-md object-cover"
            />
          ) : (
            <div className="h-16 w-16 shrink-0 rounded-md bg-neutral-100" />
          )}
          <div className="min-w-0 flex-1 text-sm">
            <p className="font-semibold text-neutral-900">
              {checkout.product.name}
            </p>
            <p className="text-neutral-700">
              {checkout.product.producerDisplayName}
            </p>
            <p className="text-neutral-700">
              {checkout.product.sizeLine} · {linePrice}
            </p>
            <p className="mt-1 text-neutral-700">
              Pickup: {pickupSummaryLabel}
            </p>
            <p className="text-neutral-600">
              {formatPickupTime(
                checkout.batch.pickupStart,
                checkout.batch.pickupEnd,
              )}{" "}
              · {checkout.batch.locationLabel}
            </p>
          </div>
        </div>
      </section>

      {checkout.isCase3ReadyNow ? (
        <section>
          <h2 className="text-xs font-bold tracking-wide text-neutral-500">
            PICKUP DAY
          </h2>
          <p className="mt-1 text-sm text-neutral-700">
            This item is on hand now. You&apos;re choosing when to pick it up.
          </p>
          <MtoPickupDatePicker
            offeringBatchId={batchId}
            quantity={quantity}
            selectedDate={pickupLocalDate}
            onSelectedDateChange={setPickupLocalDate}
          />
        </section>
      ) : null}

      {checkout.isMtoOffering && checkout.offeringBatchId ? (
        <MtoPickupDatePicker
          offeringBatchId={checkout.offeringBatchId}
          quantity={quantity}
          selectedDate={pickupLocalDate}
          onSelectedDateChange={setPickupLocalDate}
        />
      ) : null}

      <section>
        <h2 className="text-xs font-bold tracking-wide text-neutral-500">
          QUANTITY
        </h2>
        <div className="mt-2 flex items-center gap-4">
          <button
            type="button"
            aria-label="Decrease quantity"
            disabled={submitting || quantity <= 1}
            className="flex h-11 w-11 items-center justify-center rounded-md border border-neutral-300 text-lg font-semibold disabled:opacity-40"
            onClick={() => setQuantity((q) => Math.max(1, q - 1))}
          >
            −
          </button>
          <span className="min-w-[2ch] text-center text-lg font-semibold">
            {quantity}
          </span>
          <button
            type="button"
            aria-label="Increase quantity"
            disabled={submitting || quantity >= maxQty}
            className="flex h-11 w-11 items-center justify-center rounded-md border border-neutral-300 text-lg font-semibold disabled:opacity-40"
            onClick={() => setQuantity((q) => Math.min(maxQty, q + 1))}
          >
            +
          </button>
        </div>
      </section>

      <fieldset className="flex flex-col gap-3" disabled={submitting}>
        <legend className="text-xs font-bold tracking-wide text-neutral-500">
          FULFILLMENT
        </legend>
        <label className="flex cursor-pointer flex-col gap-1 rounded-md border border-neutral-200 bg-white p-3 has-checked:border-primary has-checked:ring-1 has-checked:ring-primary">
          <span className="flex items-center gap-2 text-sm font-semibold">
            <input
              type="radio"
              name="fulfillment"
              checked={fulfillment === "pickup"}
              onChange={() => setFulfillment("pickup")}
              className="h-4 w-4"
            />
            Pickup
          </span>
          <span className="pl-6 text-sm text-neutral-700">
            {pickupSummaryLabel} · {checkout.batch.locationLabel}
          </span>
        </label>
        {deliveryEligible ? (
          <label className="flex cursor-pointer flex-col gap-1 rounded-md border border-neutral-200 bg-white p-3 has-checked:border-primary has-checked:ring-1 has-checked:ring-primary">
            <span className="flex items-center gap-2 text-sm font-semibold">
              <input
                type="radio"
                name="fulfillment"
                checked={fulfillment === "delivery"}
                onChange={() => setFulfillment("delivery")}
                className="h-4 w-4"
              />
              {formatDeliveryFeeLabel(checkout.deliveryFeeCents)}
            </span>
            {memberZip ? (
              <span className="pl-6 text-sm text-neutral-700">
                To ZIP {memberZip}
              </span>
            ) : null}
          </label>
        ) : null}
        {deliveryEligible ? (
          <p className="text-xs text-neutral-600">
            Delivery arrangement made directly with the producer after order.
          </p>
        ) : null}
      </fieldset>

      <fieldset className="flex flex-col gap-2" disabled={submitting}>
        <legend className="text-xs font-bold tracking-wide text-neutral-500">
          PAYMENT
        </legend>
        {(isTradeCheckout ? (["trade"] as const) : checkout.paymentOptions).map((option) => (
          <label
            key={option}
            className="flex cursor-pointer items-center gap-2 rounded-md border border-neutral-200 bg-white p-3 text-sm font-medium capitalize has-checked:border-primary has-checked:ring-1 has-checked:ring-primary"
          >
            <input
              type="radio"
              name="payment"
              checked={payment === option}
              onChange={() => setPayment(option)}
              className="h-4 w-4"
            />
            {option === "either" ? "Either" : option}
          </label>
        ))}
      </fieldset>

      <section className="flex flex-col gap-2">
        <label
          htmlFor="checkout-note"
          className="flex flex-col gap-1 text-sm"
        >
          <span className="text-xs font-bold tracking-wide text-neutral-500">
            NOTE (OPTIONAL)
          </span>
          <textarea
            id="checkout-note"
            name="memberNote"
            rows={4}
            value={note}
            maxLength={MEMBER_NOTE_MAX_LENGTH}
            placeholder={MEMBER_NOTE_CHECKOUT_PLACEHOLDER}
            onChange={(e) => setNote(e.target.value)}
            disabled={submitting}
            aria-describedby={
              showTradeNoteHelper ? "checkout-note-helper" : undefined
            }
            className="min-h-24 w-full rounded-md border border-neutral-200 bg-white px-3 py-2 text-sm text-neutral-900 placeholder:text-neutral-500 disabled:opacity-60"
          />
        </label>
        {showTradeNoteHelper ? (
          <p id="checkout-note-helper" className="text-sm text-neutral-600">
            For trades, describe what you&apos;re offering.
          </p>
        ) : (
          <p className="text-sm text-neutral-600">
            Tell the producer anything they need to fill this order.
          </p>
        )}
        {noteError ? (
          <p ref={noteErrorRef} className="text-sm text-danger" role="alert">
            {noteError}
          </p>
        ) : null}
      </section>

      <section aria-live="polite" className="text-sm font-semibold text-neutral-900">
        <h2 className="text-xs font-bold tracking-wide text-neutral-500">
          TOTAL
        </h2>
        <p className="mt-1">{totalSummary}</p>
      </section>

      <MemberStickyCtaBar error={submitError}>
        <button
          type="button"
          disabled={submitting}
          onClick={() => void placeOrder()}
          className="flex h-12 w-full items-center justify-center rounded-md bg-primary text-base font-semibold text-white disabled:opacity-60"
        >
          {submitting
            ? isTradeCheckout
              ? "Submitting trade…"
              : "Placing order…"
            : isTradeCheckout
              ? "Place trade offer"
              : checkout.isMtoOffering && pickupSummaryLabel
                ? `Place order — pickup ${pickupSummaryLabel}`
                : "Place order"}
        </button>
      </MemberStickyCtaBar>
    </div>
  );
}
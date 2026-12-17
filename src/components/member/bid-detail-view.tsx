"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useState } from "react";

import type { MemberBidDetailDto } from "@/lib/bid/member-bid-detail-types";
import { formatBidMoney } from "@/lib/bid/types";
import {
  MEMBER_NOTE_CHECKOUT_PLACEHOLDER,
  MEMBER_NOTE_MAX_LENGTH,
} from "@/lib/order/types";

function StatusBadge({ label }: { label: string }) {
  const tone =
    label === "Winning" || label === "Won"
      ? "bg-primary/10 text-primary"
      : label === "Outbid"
        ? "bg-secondary/15 text-secondary"
        : "bg-neutral-100 text-neutral-700";

  return (
    <span
      className={`inline-flex rounded-full px-3 py-1 text-sm font-semibold ${tone}`}
    >
      {label}
    </span>
  );
}

function SectionTitle({ children }: { children: string }) {
  return (
    <h2 className="text-xs font-bold tracking-wide text-neutral-500">
      {children}
    </h2>
  );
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
    return `Auction ends in ${hours}h ${minutes}m`;
  }
  if (minutes > 0) {
    return `Auction ends in ${minutes}m`;
  }
  return "Auction ends soon";
}

export function BidDetailView({ initial }: { initial: MemberBidDetailDto }) {
  const router = useRouter();
  const [bid, setBid] = useState(initial);
  const [toast, setToast] = useState<string | null>(null);
  const [amountInput, setAmountInput] = useState("");
  const [placing, setPlacing] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [countdown, setCountdown] = useState<string | null>(null);
  const [fulfillment, setFulfillment] = useState<"pickup" | "delivery">("pickup");
  const [memberNote, setMemberNote] = useState("");
  const [confirming, setConfirming] = useState(false);
  const [confirmError, setConfirmError] = useState<string | null>(null);

  const showToast = useCallback((message: string) => {
    setToast(message);
    window.setTimeout(() => setToast(null), 2500);
  }, []);

  const refreshBid = useCallback(async () => {
    const res = await fetch(`/api/bids/${bid.ref}`);
    if (res.ok) {
      const data = (await res.json()) as { bid: MemberBidDetailDto };
      setBid(data.bid);
    }
    router.refresh();
  }, [bid.ref, router]);

  useEffect(() => {
    const tick = () => {
      setCountdown(formatAuctionCountdown(bid.endsAt));
    };
    tick();
    const id = window.setInterval(tick, 30_000);
    return () => window.clearInterval(id);
  }, [bid.endsAt]);

  const defaultAmount = useMemo(() => {
    return (bid.minimumBidCents / 100).toFixed(2);
  }, [bid.minimumBidCents]);

  useEffect(() => {
    if (bid.showBidForm && amountInput === "") {
      setAmountInput(defaultAmount);
    }
  }, [bid.showBidForm, defaultAmount, amountInput]);

  async function onPlaceBid(event: React.FormEvent) {
    event.preventDefault();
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
        auctionId: bid.auctionId,
        amountCents,
      }),
    });

    const payload = (await res.json()) as {
      error?: string;
      bid?: MemberBidDetailDto;
    };

    if (!res.ok) {
      setFormError(payload.error ?? "Could not place bid.");
      if (res.status === 409) {
        await refreshBid();
      }
      setPlacing(false);
      return;
    }

    if (payload.bid) {
      setBid(payload.bid);
    } else {
      await refreshBid();
    }
    showToast("Bid placed.");
    setPlacing(false);
  }

  const showCountdown =
    bid.auctionStatus === "open" && countdown && countdown !== "Auction ended";

  async function onConfirmWin(event: React.FormEvent) {
    event.preventDefault();
    if (!bid.canConfirmWin) return;
    if (fulfillment === "delivery" && !bid.deliveryEligible) {
      setConfirmError("Delivery is not available for your ZIP on this lot.");
      return;
    }
    setConfirming(true);
    setConfirmError(null);

    const res = await fetch(`/api/auctions/${bid.auctionId}/confirm`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        fulfillmentMethod: fulfillment,
        paymentPreference: "cash",
        memberNote: memberNote.trim() || null,
      }),
    });
    const payload = (await res.json()) as {
      error?: string;
      bid?: MemberBidDetailDto;
      orderRef?: string;
    };

    if (!res.ok) {
      setConfirmError(payload.error ?? "Could not confirm.");
      setConfirming(false);
      return;
    }

    if (payload.bid) {
      setBid(payload.bid);
    } else {
      await refreshBid();
    }
    showToast("Order confirmed.");
    setConfirming(false);
  }

  return (
    <div className="flex flex-col gap-6 px-4 py-6 pb-24 text-sm text-neutral-700">
      <header className="space-y-1">
        <h1 className="text-xl font-semibold text-neutral-900">{bid.productName}</h1>
        <p className="text-neutral-600">from {bid.producerName}</p>
        <div className="flex flex-wrap items-center gap-2 pt-2">
          <StatusBadge
            label={
              bid.auctionStatus === "cancelled" ? "Auction cancelled" : bid.statusLabel
            }
          />
          {showCountdown ? (
            <span className="text-sm text-neutral-600">{countdown}</span>
          ) : null}
        </div>
      </header>

      <section className="space-y-1">
        <SectionTitle>YOUR BID</SectionTitle>
        <p className="text-lg font-semibold text-neutral-900">{bid.yourBidLabel}</p>
      </section>

      <section className="space-y-1">
        <SectionTitle>CURRENT HIGH BID</SectionTitle>
        <p className="text-lg font-semibold text-neutral-900">
          {bid.currentHighDisplayLine}
        </p>
      </section>

      <section className="space-y-1">
        <SectionTitle>LOT</SectionTitle>
        <p>{bid.lotLine}</p>
      </section>

      {bid.auctionStatus === "open" ? (
        <section className="space-y-2">
          <SectionTitle>WHEN IT CLOSES</SectionTitle>
          <p>
            Highest bidder wins and has {bid.confirmWindowHours}h to confirm.
          </p>
        </section>
      ) : null}

      {bid.canConfirmWin ? (
        <form
          className="space-y-3 rounded-lg border border-primary/30 bg-primary/5 p-4"
          onSubmit={(e) => void onConfirmWin(e)}
        >
          <p className="font-semibold text-neutral-900">
            {bid.confirmTotalLabel ?? "Confirm your win"}
          </p>
          {bid.confirmDeadlineAt ? (
            <p className="text-neutral-600">
              Confirm before{" "}
              {new Intl.DateTimeFormat("en-US", {
                dateStyle: "medium",
                timeStyle: "short",
              }).format(new Date(bid.confirmDeadlineAt))}
            </p>
          ) : null}
          <fieldset className="space-y-2">
            <legend className="text-xs font-bold tracking-wide text-neutral-500">
              FULFILLMENT
            </legend>
            <label className="flex min-h-11 items-center gap-2">
              <input
                type="radio"
                name="fulfillment"
                checked={fulfillment === "pickup"}
                onChange={() => setFulfillment("pickup")}
              />
              Pickup
            </label>
            {bid.deliveryEligible ? (
              <label className="flex min-h-11 items-center gap-2">
                <input
                  type="radio"
                  name="fulfillment"
                  checked={fulfillment === "delivery"}
                  onChange={() => setFulfillment("delivery")}
                />
                Delivery (to ZIP on file)
              </label>
            ) : null}
          </fieldset>
          <label className="flex flex-col gap-1 text-sm" htmlFor="bid-confirm-note">
            <span className="text-xs font-bold tracking-wide text-neutral-500">
              NOTE (OPTIONAL)
            </span>
            <textarea
              id="bid-confirm-note"
              name="memberNote"
              rows={4}
              value={memberNote}
              maxLength={MEMBER_NOTE_MAX_LENGTH}
              placeholder={MEMBER_NOTE_CHECKOUT_PLACEHOLDER}
              onChange={(e) => setMemberNote(e.target.value)}
              disabled={confirming}
              className="min-h-24 w-full rounded-md border border-neutral-200 bg-white px-3 py-2 text-sm text-neutral-900 placeholder:text-neutral-500 disabled:opacity-60"
            />
          </label>
          <p className="text-sm text-neutral-600">
            Tell the producer anything they need to fill this order.
          </p>
          {confirmError ? (
            <p className="text-sm text-danger">{confirmError}</p>
          ) : null}
          <button
            type="submit"
            disabled={confirming}
            className="min-h-11 w-full rounded-md bg-primary text-sm font-semibold text-white disabled:opacity-60"
          >
            {confirming ? "Confirming…" : "Confirm win"}
          </button>
        </form>
      ) : null}

      {bid.orderRef ? (
        <Link
          href={`/order/${bid.orderRef}`}
          className="flex min-h-11 items-center justify-center rounded-md bg-primary text-sm font-semibold text-white"
        >
          View order
        </Link>
      ) : null}

      {bid.showBidForm ? (
        <form
          className="space-y-3 rounded-lg border border-neutral-200 bg-white p-4"
          onSubmit={(e) => void onPlaceBid(e)}
        >
          <p className="font-semibold text-neutral-900">
            Current high:{" "}
            {bid.currentHighCents != null
              ? formatBidMoney(bid.currentHighCents)
              : "—"}
          </p>
          <p className="text-neutral-600">{bid.minimumBidLabel}</p>
          <label className="block space-y-1">
            <span className="text-xs font-semibold uppercase tracking-wide text-neutral-500">
              Your bid
            </span>
            <div className="flex items-center gap-2">
              <span className="text-neutral-600">$</span>
              <input
                type="number"
                inputMode="decimal"
                step="0.01"
                min={(bid.minimumBidCents / 100).toFixed(2)}
                value={amountInput}
                onChange={(e) => setAmountInput(e.target.value)}
                className="min-h-11 w-full rounded-md border border-neutral-200 px-3 text-base text-neutral-900"
                aria-label="Bid amount in dollars"
              />
            </div>
          </label>
          {formError ? <p className="text-sm text-danger">{formError}</p> : null}
          <button
            type="submit"
            disabled={placing}
            className="min-h-11 w-full rounded-md bg-primary text-sm font-semibold text-white disabled:opacity-60"
          >
            {placing ? "Placing…" : "Place bid"}
          </button>
        </form>
      ) : null}

      <Link
        href={`/p/${bid.productId}`}
        className="flex min-h-11 items-center justify-center rounded-md border border-neutral-200 bg-white text-sm font-semibold text-neutral-900"
      >
        View auction
      </Link>

      {toast ? (
        <div
          role="status"
          className="fixed bottom-20 left-4 right-4 z-50 mx-auto max-w-md rounded-lg bg-neutral-900 px-4 py-3 text-center text-sm font-medium text-white shadow-lg"
        >
          {toast}
        </div>
      ) : null}
    </div>
  );
}
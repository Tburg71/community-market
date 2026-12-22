"use client";

import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  forwardRef,
  useCallback,
  useRef,
  useState,
  type ReactNode,
} from "react";

import {
  MemberInlineSubmitError,
  memberStickyCtaContentPaddingStyle,
  useMemberStickyCtaErrorScroll,
} from "@/components/layout/member-sticky-cta-bar";
import { OrderTrustRatingSection } from "@/components/member/rate-counterparty-dialog";
import { SettledAmountDialog } from "@/components/producer/settled-amount-dialog";
import { useModalA11y } from "@/lib/a11y/use-modal-a11y";
import type { ProducerOrderDetailDto } from "@/lib/order/producer-order-types";
import { formatTimelineWhen } from "@/lib/order/order-member-display";
import { showMarkReadyBeforePickupHint } from "@/lib/order/producer-order-display";

function SectionTitle({ children }: { children: string }) {
  return (
    <h2 className="text-xs font-bold tracking-wide text-neutral-500">
      {children}
    </h2>
  );
}

function StatusBadge({ label }: { label: string }) {
  return (
    <span className="inline-flex rounded-full bg-primary/10 px-3 py-1 text-sm font-semibold text-primary">
      {label}
    </span>
  );
}

function settledDollars(cents: number | null): string {
  if (cents == null) return "";
  return (cents / 100).toFixed(2);
}

export function ProducerOrderDetailView({
  initial,
}: {
  initial: ProducerOrderDetailDto;
}) {
  const router = useRouter();
  const [order, setOrder] = useState(initial);
  const [pickupOpen, setPickupOpen] = useState(false);
  const [settledOpen, setSettledOpen] = useState(false);
  const [settledEdit, setSettledEdit] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [cancelOpen, setCancelOpen] = useState(false);
  const [cancelReason, setCancelReason] = useState("");
  const [toast, setToast] = useState<string | null>(null);

  const showToast = useCallback((message: string) => {
    setToast(message);
    window.setTimeout(() => setToast(null), 2500);
  }, []);

  const refreshOrder = async () => {
    const res = await fetch(`/api/producer/orders/${order.ref}`);
    if (res.ok) {
      const data = (await res.json()) as { order: ProducerOrderDetailDto };
      setOrder(data.order);
    }
    router.refresh();
  };

  const submitSettled = async (payload: {
    mode: "as_confirmed" | "different_amount";
    amountCents: number | null;
    settledNotes: string | null;
  }) => {
    setSubmitting(true);
    setActionError(null);
    const body =
      payload.mode === "as_confirmed" ?
        { mode: "as_confirmed" as const }
      : {
          mode: "different_amount" as const,
          amountCents: payload.amountCents ?? 0,
          settledNotes: payload.settledNotes,
        };

    try {
      const url =
        settledEdit ?
          `/api/producer/orders/${order.ref}/settled-amount`
        : `/api/orders/${order.ref}/mark-picked-up`;
      const method = settledEdit ? "PATCH" : "POST";
      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const data = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) {
        setActionError(data.error ?? "Something went wrong.");
        setSubmitting(false);
        return;
      }
      setPickupOpen(false);
      setSettledOpen(false);
      setSettledEdit(false);
      setSubmitting(false);
      await refreshOrder();
      showToast(settledEdit ? "Settled amount updated." : "Order marked picked up.");
    } catch {
      setActionError("Something went wrong.");
      setSubmitting(false);
    }
  };

  const onCancel = async () => {
    setSubmitting(true);
    setActionError(null);
    try {
      const res = await fetch(`/api/producer/orders/${order.ref}/cancel`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ reason: cancelReason }),
      });
      const data = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) {
        setActionError(data.error ?? "Could not cancel order.");
        setSubmitting(false);
        return;
      }
      setCancelOpen(false);
      setSubmitting(false);
      setCancelReason("");
      await refreshOrder();
      showToast("Order cancelled.");
    } catch {
      setActionError("Could not cancel order.");
      setSubmitting(false);
    }
  };

  const submitErrorRef = useRef<HTMLDivElement>(null);
  useMemberStickyCtaErrorScroll(actionError, submitErrorRef);

  return (
    <>
      <main
        className="flex flex-col gap-6 px-4 py-6"
        style={memberStickyCtaContentPaddingStyle(false, {
          stickyStackRem: 11.25,
        })}
      >
        <StatusBadge label={order.statusLabel} />

        {order.skillLabels.length > 0 ? (
          <div className="flex flex-col gap-2">
            <SectionTitle>SKILLS OFFERED</SectionTitle>
            <ul className="flex flex-col gap-2">
              {order.skillLabels.map((skill) => (
                <li
                  key={skill}
                  className="rounded-md border border-neutral-200 bg-white p-3 text-sm font-semibold text-neutral-900"
                >
                  {skill}
                </li>
              ))}
            </ul>
          </div>
        ) : null}

        <div className="flex flex-col gap-3">
          {order.items.map((item) => (
            <div
              key={item.productId}
              className="flex gap-3 rounded-md border border-neutral-200 bg-white p-3"
            >
              {item.imageUrl ? (
                <div className="relative h-16 w-16 shrink-0 overflow-hidden rounded-md bg-neutral-100">
                  <Image
                    src={item.imageUrl}
                    alt=""
                    fill
                    className="object-cover"
                    sizes="64px"
                  />
                </div>
              ) : (
                <div className="flex h-16 w-16 items-center justify-center rounded-md bg-neutral-100 text-xs text-neutral-500">
                  No photo
                </div>
              )}
              <div>
                <p className="font-semibold text-neutral-900">{item.name}</p>
                <p className="text-sm text-neutral-600">
                  {item.quantity} × {item.sizeLine} · {item.linePriceLabel}
                </p>
              </div>
            </div>
          ))}
        </div>

        <div className="flex flex-col gap-1">
          <SectionTitle>BUYER</SectionTitle>
          <p className="text-base font-semibold text-neutral-900">
            {order.buyerFirstName}
          </p>
          <a
            href={`tel:${order.buyerPhoneE164}`}
            className="min-h-11 text-sm font-semibold text-primary"
          >
            {order.buyerPhoneDisplay}
          </a>
        </div>

        {order.pickup ? (
          <div className="flex flex-col gap-1">
            <SectionTitle>PICKUP</SectionTitle>
            <p className="text-sm text-neutral-800">
              {order.pickup.dateLabel}
              {order.pickup.timeLabel ? ` · ${order.pickup.timeLabel}` : ""}
            </p>
            {order.pickup.locationLabel ? (
              <p className="text-sm font-semibold text-neutral-900">
                {order.pickup.locationLabel}
              </p>
            ) : null}
            <p className="text-sm text-neutral-700">{order.pickup.addressLine}</p>
          </div>
        ) : null}

        {order.delivery ? (
          <div className="flex flex-col gap-1">
            <SectionTitle>DELIVERY</SectionTitle>
            <p className="text-sm text-neutral-800">{order.delivery.zipLine}</p>
          </div>
        ) : null}

        {order.batchId ? (
          <div className="flex flex-col gap-2">
            <SectionTitle>BATCH</SectionTitle>
            {order.batchLabel ? (
              <p className="text-sm font-semibold text-neutral-900">
                {order.batchLabel}
              </p>
            ) : null}
            {order.batchStatusLabel ? (
              <p className="text-sm capitalize text-neutral-600">
                {order.batchStatusLabel}
              </p>
            ) : null}
            <Link
              href={`/producer/batches/${order.batchId}`}
              className="min-h-11 text-sm font-semibold text-primary"
            >
              View batch
            </Link>
            {order.mtoOfferingBatchId ? (
              <Link
                href={`/producer/batches/${order.mtoOfferingBatchId}`}
                className="min-h-11 text-sm font-semibold text-primary"
              >
                MTO listing
              </Link>
            ) : null}
          </div>
        ) : null}

        <div className="flex flex-col gap-1">
          <SectionTitle>PAYMENT</SectionTitle>
          <p className="text-sm text-neutral-800">{order.paymentLine}</p>
          {order.settledAmountCents != null ? (
            <p className="text-sm text-neutral-600">
              Settled: ${settledDollars(order.settledAmountCents)}
              {order.settledNotes ? ` — ${order.settledNotes}` : ""}
            </p>
          ) : order.status === "picked_up" ? (
            <p className="text-sm text-neutral-600">
              Settled: as confirmed ({order.confirmedTotalLabel})
            </p>
          ) : null}
        </div>

        {order.memberNote ? (
          <div className="flex flex-col gap-1">
            <SectionTitle>NOTE FROM BUYER</SectionTitle>
            <p className="text-sm text-neutral-800">{order.memberNote}</p>
          </div>
        ) : null}

        {order.trustRating ? (
          <OrderTrustRatingSection
            trustRating={order.trustRating}
            submitUrl={`/api/producer/orders/${order.ref}/trust-rating`}
            onUpdated={refreshOrder}
          />
        ) : null}

        <div className="flex flex-col gap-3">
          <SectionTitle>TIMELINE</SectionTitle>
          <ul className="flex flex-col gap-2">
            {order.timeline.map((event) => (
              <li
                key={event.key}
                className="flex justify-between gap-4 text-sm text-neutral-800"
              >
                <span>{event.label}</span>
                <span className="shrink-0 text-neutral-500">
                  {event.at ? formatTimelineWhen(event.at) : "—"}
                </span>
              </li>
            ))}
          </ul>
        </div>

        {actionError ? (
          <MemberInlineSubmitError ref={submitErrorRef}>
            {actionError}
          </MemberInlineSubmitError>
        ) : null}
      </main>

      <StickyActions>
        {showMarkReadyBeforePickupHint(order.status, order.canMarkPickedUp) &&
        order.batchId ? (
          <div className="rounded-md border border-neutral-200 bg-neutral-50 p-3 text-sm text-neutral-700">
            <p>
              This order is not ready for pickup yet. When items are prepared,
              open the batch and tap{" "}
              <span className="font-semibold text-neutral-900">Mark ready</span>,
              then return here to mark this order picked up.
            </p>
            {order.batchStatusLabel ? (
              <p className="mt-2 capitalize text-neutral-600">
                Batch status: {order.batchStatusLabel}
              </p>
            ) : null}
            <Link
              href={`/producer/batches/${order.batchId}`}
              className="mt-3 inline-flex min-h-11 items-center font-semibold text-primary"
            >
              View batch
            </Link>
          </div>
        ) : null}
        {order.canMarkPickedUp ? (
          <button
            type="button"
            className="min-h-11 w-full rounded-md bg-primary text-sm font-semibold text-white"
            onClick={() => {
              setSettledEdit(false);
              setPickupOpen(true);
            }}
          >
            Mark picked up
          </button>
        ) : null}
        {order.canEditSettled ? (
          <button
            type="button"
            className="min-h-11 w-full rounded-md border border-neutral-200 bg-white text-sm font-semibold text-primary"
            onClick={() => {
              setSettledEdit(true);
              setSettledOpen(true);
            }}
          >
            Edit settled amount
          </button>
        ) : null}
        {order.canCancel ? (
          <button
            type="button"
            className="min-h-11 w-full rounded-md border border-danger text-sm font-semibold text-danger"
            onClick={() => setCancelOpen(true)}
          >
            Cancel order
          </button>
        ) : null}
      </StickyActions>

      <SettledAmountDialog
        open={pickupOpen || settledOpen}
        title={settledEdit ? "Edit settled amount" : "Mark picked up"}
        confirmedTotalLabel={order.confirmedTotalLabel}
        initialMode={
          order.settledAmountCents != null ? "different_amount" : "as_confirmed"
        }
        initialAmountDollars={settledDollars(order.settledAmountCents)}
        initialNotes={order.settledNotes ?? ""}
        submitting={submitting}
        submitLabel={settledEdit ? "Save" : "Mark picked up"}
        onSubmit={submitSettled}
        onCancel={() => {
          if (submitting) return;
          setPickupOpen(false);
          setSettledOpen(false);
          setSettledEdit(false);
        }}
      />

      <CancelOrderDialog
        open={cancelOpen}
        reason={cancelReason}
        submitting={submitting}
        onReasonChange={setCancelReason}
        onConfirm={onCancel}
        onCancel={() => {
          if (submitting) return;
          setCancelOpen(false);
        }}
      />

      {toast ? (
        <div
          className="fixed bottom-24 left-1/2 z-50 -translate-x-1/2 rounded-md bg-neutral-900 px-4 py-2 text-sm text-white"
          role="status"
        >
          {toast}
        </div>
      ) : null}
    </>
  );
}

const StickyActions = forwardRef<
  HTMLDivElement,
  {
    alert?: ReactNode;
    children: ReactNode;
  }
>(function StickyActions({ alert, children }, ref) {
  const items = Array.isArray(children) ? children.filter(Boolean) : [children];
  if (items.length === 0 && !alert) return null;
  return (
    <div
      ref={ref}
      className="fixed inset-x-0 bottom-[calc(4rem+env(safe-area-inset-bottom,0px))] z-40 mx-auto flex max-w-lg flex-col gap-2 border-t border-neutral-200 bg-white p-4 shadow-[var(--shadow-sticky)]"
    >
      {alert}
      {items}
    </div>
  );
});

function CancelOrderDialog({
  open,
  reason,
  submitting,
  onReasonChange,
  onConfirm,
  onCancel,
}: {
  open: boolean;
  reason: string;
  submitting: boolean;
  onReasonChange: (v: string) => void;
  onConfirm: () => void;
  onCancel: () => void;
}) {
  const panelRef = useModalA11y({
    open,
    onClose: onCancel,
    closeDisabled: submitting,
  });

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <button
        type="button"
        className="absolute inset-0 bg-black/40"
        aria-label="Close"
        disabled={submitting}
        onClick={submitting ? undefined : onCancel}
      />
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="producer-cancel-order-title"
        className="relative z-10 w-full max-w-sm rounded-lg bg-white p-6 shadow-[0_8px_24px_rgba(0,0,0,0.12)]"
      >
        <h3 id="producer-cancel-order-title" className="text-base font-semibold text-neutral-900">
          Cancel order?
        </h3>
        <p className="mt-3 text-sm text-neutral-600">
          Stock will be released and the buyer will be notified. This cannot be
          undone.
        </p>
        <label className="mt-4 flex flex-col gap-1 text-sm text-neutral-700">
          Reason
          <textarea
            rows={3}
            className="rounded-md border border-neutral-200 px-3 py-2"
            value={reason}
            onChange={(e) => onReasonChange(e.target.value)}
          />
        </label>
        <div className="mt-6 flex flex-col gap-2 sm:flex-row-reverse">
          <button
            type="button"
            disabled={submitting || reason.trim().length < 1}
            className="min-h-11 rounded-md bg-danger px-4 text-sm font-semibold text-white disabled:opacity-60"
            onClick={onConfirm}
          >
            {submitting ? "Working…" : "Cancel order"}
          </button>
          <button
            type="button"
            disabled={submitting}
            className="min-h-11 rounded-md border border-primary px-4 text-sm font-semibold text-primary"
            onClick={onCancel}
          >
            Keep order
          </button>
        </div>
      </div>
    </div>
  );
}
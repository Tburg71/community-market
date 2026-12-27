"use client";

import Image from "next/image";
import { useRouter } from "next/navigation";
import { Copy, X } from "lucide-react";
import { useCallback, useState } from "react";

import {
  MemberStickyCtaBar,
  memberStickyCtaContentPaddingStyle,
} from "@/components/layout/member-sticky-cta-bar";
import { OrderEditPanel } from "@/components/member/order-edit-panel";
import { OrderTrustRatingSection } from "@/components/member/rate-counterparty-dialog";
import { ConfirmationDialog } from "@/components/ui/confirmation-dialog";
import { useModalA11y } from "@/lib/a11y/use-modal-a11y";
import type { OrderDetailDto } from "@/lib/order/order-detail-types";
import {
  formatOrderItemQuantityLine,
  formatOrderItemTotalLineFromLabel,
  formatTimelineWhen,
} from "@/lib/order/order-member-display";

async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    return false;
  }
}

function StatusBadge({ label }: { label: string }) {
  return (
    <span className="inline-flex rounded-full bg-primary/10 px-3 py-1 text-sm font-semibold text-primary">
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

export function OrderDetailView({ initial }: { initial: OrderDetailDto }) {
  const router = useRouter();
  const [order, setOrder] = useState(initial);
  const [toast, setToast] = useState<string | null>(null);
  const [editOpen, setEditOpen] = useState(false);
  const [cancelOpen, setCancelOpen] = useState(false);
  const [cancelling, setCancelling] = useState(false);
  const [cancelError, setCancelError] = useState<string | null>(null);
  const [confirmingReceipt, setConfirmingReceipt] = useState(false);
  const [confirmReceiptError, setConfirmReceiptError] = useState<string | null>(
    null,
  );
  const [qrModal, setQrModal] = useState<OrderDetailDto["paymentQrs"][0] | null>(
    null,
  );
  const qrPanelRef = useModalA11y({
    open: qrModal !== null,
    onClose: () => setQrModal(null),
  });

  const showToast = useCallback((message: string) => {
    setToast(message);
    window.setTimeout(() => setToast(null), 2500);
  }, []);

  const onCopyAddress = async () => {
    if (!order.pickup) return;
    const ok = await copyText(order.pickup.addressLine);
    showToast(
      ok
        ? "Address copied."
        : "Couldn't copy. Select the address manually.",
    );
  };

  const onCopyHandle = async (handle: string) => {
    const ok = await copyText(handle);
    showToast(
      ok ? "Handle copied." : "Couldn't copy. Select the handle manually.",
    );
  };

  const refreshOrder = async () => {
    const detailRes = await fetch(`/api/orders/${order.ref}`);
    if (detailRes.ok) {
      const data = (await detailRes.json()) as { order: OrderDetailDto };
      setOrder(data.order);
    }
  };

  const onConfirmReceipt = async () => {
    setConfirmingReceipt(true);
    setConfirmReceiptError(null);
    try {
      const res = await fetch(`/api/orders/${order.ref}/confirm-receipt`, {
        method: "POST",
      });
      const body = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) {
        setConfirmReceiptError(body.error ?? "Could not confirm receipt.");
        setConfirmingReceipt(false);
        return;
      }
      router.refresh();
      await refreshOrder();
      setConfirmingReceipt(false);
      showToast("Receipt confirmed.");
    } catch {
      setConfirmReceiptError("Could not confirm receipt.");
      setConfirmingReceipt(false);
    }
  };

  const onConfirmCancel = async () => {
    setCancelling(true);
    setCancelError(null);
    try {
      const res = await fetch(`/api/orders/${order.ref}/cancel`, {
        method: "POST",
      });
      const body = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) {
        setCancelError(body.error ?? "Could not cancel order.");
        setCancelling(false);
        return;
      }
      setCancelOpen(false);
      setCancelling(false);
      router.refresh();
      await refreshOrder();
      showToast("Order cancelled.");
    } catch {
      setCancelError("Could not cancel order.");
      setCancelling(false);
    }
  };

  const showPayment = order.status !== "cancelled";
  const stickyAlertMessage = cancelError ?? confirmReceiptError;

  return (
    <>
      <main
        className="flex flex-col gap-6 px-4 py-6"
        style={memberStickyCtaContentPaddingStyle(Boolean(stickyAlertMessage))}
      >
        <StatusBadge label={order.statusLabel} />

        {editOpen && order.edit ? (
          <OrderEditPanel
            orderRef={order.ref}
            edit={order.edit}
            onSaved={(next) => {
              setOrder(next);
              setEditOpen(false);
              showToast("Order updated.");
              router.refresh();
            }}
            onCancel={() => setEditOpen(false)}
          />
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
                <div className="h-16 w-16 shrink-0 rounded-md bg-neutral-100" />
              )}
              <div className="min-w-0 flex-1">
                <p className="font-semibold text-neutral-900">{item.name}</p>
                <p className="text-sm text-neutral-700">
                  {formatOrderItemQuantityLine(item.quantity, item.sizeLine)}
                </p>
                <p className="text-sm font-medium text-neutral-900">
                  {formatOrderItemTotalLineFromLabel(item.linePriceLabel)}
                </p>
              </div>
            </div>
          ))}
        </div>

        {order.pickup ? (
          <section className="flex flex-col gap-2">
            <SectionTitle>PICKUP</SectionTitle>
            <p className="text-sm text-neutral-900">
              {order.pickup.dateLabel}
              {order.pickup.timeLabel ? ` · ${order.pickup.timeLabel}` : ""}
            </p>
            {order.pickup.locationLabel ? (
              <p className="text-sm font-medium text-neutral-900">
                {order.pickup.locationLabel}
              </p>
            ) : null}
            <div className="flex items-start gap-2">
              <p className="flex-1 text-sm text-neutral-700">
                {order.pickup.addressLine}
              </p>
              <button
                type="button"
                className="flex min-h-11 min-w-11 items-center justify-center rounded-md border border-neutral-200 text-neutral-700"
                aria-label="Copy pickup address"
                onClick={() => void onCopyAddress()}
              >
                <Copy className="h-5 w-5" aria-hidden />
              </button>
            </div>
            {order.pickup.arrivalNote ? (
              <p className="text-sm text-neutral-600">
                Call when you arrive: {order.pickup.arrivalNote}
              </p>
            ) : null}
            <a
              href={`tel:${order.producerPhoneE164}`}
              className="text-sm font-semibold text-primary"
            >
              {order.producerPhoneDisplay}
            </a>
          </section>
        ) : null}

        {order.delivery ? (
          <section className="flex flex-col gap-2">
            <SectionTitle>DELIVERY</SectionTitle>
            <p className="text-sm text-neutral-700">
              Delivery to buyer in ZIP {order.delivery.buyerPostalCode}. Arrange
              directly with {order.producerDisplayName}.
            </p>
            <a
              href={`tel:${order.producerPhoneE164}`}
              className="text-sm font-semibold text-primary"
            >
              {order.producerPhoneDisplay}
            </a>
          </section>
        ) : null}

        {showPayment ? (
          <section className="flex flex-col gap-1">
            <SectionTitle>PAYMENT</SectionTitle>
            <p className="text-sm text-neutral-900">{order.paymentLine}</p>
          </section>
        ) : null}

        {order.showPaymentQrs && order.paymentQrs.length > 0 ? (
          <section className="flex flex-col gap-3">
            <SectionTitle>PAY THE PRODUCER</SectionTitle>
            <div className="flex flex-wrap gap-2">
              {order.paymentQrs.map((qr) => (
                <button
                  key={qr.id}
                  type="button"
                  className="min-h-11 rounded-md border border-neutral-200 bg-white px-4 py-2 text-sm font-semibold text-neutral-900"
                  aria-label={`Show ${qr.platformLabel} QR code`}
                  onClick={() => setQrModal(qr)}
                >
                  {qr.platformLabel}
                </button>
              ))}
            </div>
            {order.qrDisclaimer ? (
              <p className="text-xs text-neutral-600">{order.qrDisclaimer}</p>
            ) : null}
          </section>
        ) : null}

        {order.memberNote ? (
          <section className="flex flex-col gap-1">
            <SectionTitle>NOTE</SectionTitle>
            <p className="text-sm text-neutral-700">&ldquo;{order.memberNote}&rdquo;</p>
          </section>
        ) : null}

        {order.trustRating ? (
          <OrderTrustRatingSection
            trustRating={order.trustRating}
            submitUrl={`/api/orders/${order.ref}/trust-rating`}
            onUpdated={refreshOrder}
          />
        ) : null}

        <section className="flex flex-col gap-2">
          <SectionTitle>TIMELINE</SectionTitle>
          <ul className="list-none space-y-2" role="list">
            {order.timeline.map((event) => (
              <li
                key={event.key}
                className="flex justify-between gap-4 text-sm text-neutral-700"
              >
                <span className="text-neutral-900">{event.label}</span>
                <span className="shrink-0 text-neutral-600">
                  {event.at ? formatTimelineWhen(event.at) : "—"}
                </span>
              </li>
            ))}
          </ul>
        </section>

      </main>

      {order.editable && order.edit && !editOpen ? (
        <MemberStickyCtaBar error={stickyAlertMessage}>
          <button
            type="button"
            className="flex h-11 w-full items-center justify-center rounded-md bg-primary text-sm font-semibold text-white"
            onClick={() => setEditOpen(true)}
          >
            Edit order
          </button>
          {order.cancellable ? (
            <button
              type="button"
              className="mt-2 flex h-11 w-full items-center justify-center rounded-md border border-danger text-sm font-semibold text-danger"
              onClick={() => setCancelOpen(true)}
            >
              Cancel order
            </button>
          ) : null}
        </MemberStickyCtaBar>
      ) : null}

      {order.canConfirmReceipt || (order.cancellable && !order.editable) ? (
        <MemberStickyCtaBar error={stickyAlertMessage}>
          {order.canConfirmReceipt ? (
            <button
              type="button"
              disabled={confirmingReceipt}
              className="flex h-11 w-full items-center justify-center rounded-md bg-primary text-sm font-semibold text-white disabled:opacity-60"
              onClick={() => void onConfirmReceipt()}
            >
              {confirmingReceipt ? "Working…" : "Confirm receipt"}
            </button>
          ) : null}
          {order.cancellable && !order.editable ? (
            <button
              type="button"
              className={`flex h-11 w-full items-center justify-center rounded-md border border-danger text-sm font-semibold text-danger ${
                order.canConfirmReceipt ? "mt-2" : ""
              }`}
              onClick={() => setCancelOpen(true)}
            >
              Cancel order
            </button>
          ) : null}
        </MemberStickyCtaBar>
      ) : null}

      <ConfirmationDialog
        open={cancelOpen}
        title="Cancel this order?"
        body="The producer will be notified and your spot will be released."
        confirmLabel="Cancel order"
        destructive
        submitting={cancelling}
        onConfirm={() => void onConfirmCancel()}
        onCancel={() => {
          if (!cancelling) setCancelOpen(false);
        }}
      />

      {qrModal ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <button
            type="button"
            className="absolute inset-0 bg-black/40"
            aria-label="Close QR code"
            onClick={() => setQrModal(null)}
          />
          <div
            ref={qrPanelRef}
            role="dialog"
            aria-modal="true"
            aria-labelledby="order-qr-modal-title"
            className="relative z-10 max-h-[90vh] w-full max-w-sm overflow-y-auto rounded-lg bg-white p-6"
          >
            <div className="flex items-start justify-between gap-2">
              <h3
                id="order-qr-modal-title"
                className="text-base font-semibold text-neutral-900"
              >
                {qrModal.platformLabel}
              </h3>
              <button
                type="button"
                className="min-h-11 min-w-11 rounded-md text-neutral-600"
                aria-label="Close"
                onClick={() => setQrModal(null)}
              >
                <X className="mx-auto h-5 w-5" aria-hidden />
              </button>
            </div>
            <div className="relative mx-auto mt-4 aspect-square w-full max-w-xs">
              <Image
                src={qrModal.qrImageUrl}
                alt={`${qrModal.platformLabel} payment QR code`}
                fill
                className="object-contain"
                sizes="320px"
              />
            </div>
            {qrModal.handle ? (
              <div className="mt-4 flex items-center gap-2">
                <p className="min-w-0 flex-1 truncate text-sm text-neutral-900">
                  {qrModal.handle}
                </p>
                <button
                  type="button"
                  className="flex min-h-11 min-w-11 items-center justify-center rounded-md border border-neutral-200"
                  aria-label={`Copy ${qrModal.platformLabel} handle`}
                  onClick={() => void onCopyHandle(qrModal.handle ?? "")}
                >
                  <Copy className="h-5 w-5" aria-hidden />
                </button>
              </div>
            ) : null}
            {order.qrDisclaimer ? (
              <p className="mt-4 text-xs text-neutral-600">
                {order.qrDisclaimer}
              </p>
            ) : null}
          </div>
        </div>
      ) : null}

      {toast ? (
        <div
          className="fixed bottom-24 left-1/2 z-50 -translate-x-1/2 rounded-md bg-neutral-900 px-4 py-2 text-sm text-white shadow-lg"
          role="status"
        >
          {toast}
        </div>
      ) : null}
    </>
  );
}
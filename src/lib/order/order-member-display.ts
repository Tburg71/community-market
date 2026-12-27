import type { OrderStatus, PaymentPref, PaymentQrPlatform } from "@prisma/client";

import { isBatchCloseDue } from "@/lib/batch/transitions";
import { formatPrice } from "@/lib/member/product-detail-service";

import type { OrderTimelineEvent } from "./order-detail-types";

export const ORDER_CANCEL_BLOCKED_MESSAGE =
  "This order can no longer be cancelled.";

const PLATFORM_LABELS: Record<PaymentQrPlatform, string> = {
  venmo: "Venmo",
  cashapp: "Cash App",
  paypal: "PayPal",
  monero: "Monero",
  bitcoin: "Bitcoin",
  other: "Other",
};

export function formatOrderDisplayRef(orderId: string): string {
  const suffix = orderId.replace(/[^a-z0-9]/gi, "").slice(-4).toUpperCase();
  return `ORD-${suffix.padStart(4, "0").slice(-4)}`;
}

export function formatUsPhoneDisplay(e164: string): string {
  const digits = e164.replace(/\D/g, "");
  const ten =
    digits.length === 11 && digits.startsWith("1") ? digits.slice(1) : digits;
  if (ten.length !== 10) return e164;
  return `(${ten.slice(0, 3)}) ${ten.slice(3, 6)}-${ten.slice(6)}`;
}

export function formatPickupAddressLine(input: {
  streetAddress: string;
  city: string;
  state: string;
  postalCode: string;
}): string {
  return `${input.streetAddress}, ${input.city}, ${input.state} ${input.postalCode}`;
}

export function formatPaymentPreferenceLabel(
  preference: PaymentPref,
  totalLabel: string,
): string {
  switch (preference) {
    case "cash":
      return `Cash (${totalLabel})`;
    case "trade":
      return `Trade (${totalLabel})`;
    case "either":
      return `Cash or trade (${totalLabel})`;
    case "qr":
      return `QR payment (${totalLabel})`;
    default:
      return totalLabel;
  }
}

export function paymentQrPlatformLabel(platform: PaymentQrPlatform): string {
  return PLATFORM_LABELS[platform];
}

export function paymentQrDisclaimer(producerDisplayName: string): string {
  return `QR codes uploaded by ${producerDisplayName}. ${producerDisplayName} does not verify payment destinations. Confirm the recipient before paying.`;
}

export function formatTimelineWhen(iso: string): string {
  const date = new Date(iso);
  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  }).format(date);
}

/** List/card copy for when the member placed the order (matches M9/P14 timeline). */
export function formatOrderPlacedLine(requestedAtIso: string): string {
  return `Placed ${formatTimelineWhen(requestedAtIso)}`;
}

/** Member order summary: quantity + unit size (e.g. Quantity: 2 × 1 gal). */
export function formatOrderItemQuantityLine(
  quantity: number,
  sizeLine: string,
): string {
  return `Quantity: ${quantity} × ${sizeLine}`;
}

/** Member order summary line total label. */
export function formatOrderItemTotalLine(lineTotalCents: number): string {
  return formatOrderItemTotalLineFromLabel(
    formatPrice(lineTotalCents) ?? "$0.00",
  );
}

/** Same as {@link formatOrderItemTotalLine} when the amount is already formatted. */
export function formatOrderItemTotalLineFromLabel(
  formattedTotal: string,
): string {
  return `Total: ${formattedTotal}`;
}

export function buildOrderTimeline(input: {
  status: OrderStatus;
  requestedAt: string;
  readyAt: string | null;
  pickedUpAt: string | null;
}): OrderTimelineEvent[] {
  const events: OrderTimelineEvent[] = [
    {
      key: "placed",
      label: "Order placed",
      at: input.requestedAt,
    },
  ];

  if (input.status === "cancelled") {
    events.push({ key: "cancelled", label: "Order cancelled", at: null });
    return events;
  }

  if (input.readyAt) {
    events.push({
      key: "ready",
      label: "Marked ready",
      at: input.readyAt,
    });
  }

  if (input.pickedUpAt) {
    events.push({
      key: "picked_up",
      label: "Picked up",
      at: input.pickedUpAt,
    });
  }

  return events;
}

export const ORDER_EDIT_BLOCKED_MESSAGE =
  "This order can no longer be edited.";

export function canMemberCancelOrder(
  order: { status: OrderStatus },
  batch: { status: string; closeAt: Date } | null,
  now: Date = new Date(),
): boolean {
  if (order.status !== "ordered") {
    return false;
  }
  if (!batch) {
    return false;
  }
  if (batch.status !== "open") {
    return false;
  }
  if (isBatchCloseDue(batch.closeAt, now)) {
    return false;
  }
  return true;
}

/** Same window as cancel: `ordered` while the batch is still open before close. */
export function canMemberEditOrder(
  order: { status: OrderStatus; skillsWanted?: unknown[] },
  batch: { status: string; closeAt: Date } | null,
  now: Date = new Date(),
): boolean {
  if (order.status !== "ordered") {
    return false;
  }
  if (order.skillsWanted && order.skillsWanted.length > 0) {
    return true;
  }
  return canMemberCancelOrder(order, batch, now);
}

export function orderStatusBadgeLabel(status: OrderStatus): string {
  switch (status) {
    case "ordered":
      return "Ordered";
    case "ready":
      return "Ready";
    case "picked_up":
      return "Picked up";
    case "cancelled":
      return "Cancelled";
    default:
      return status;
  }
}

export function shouldShowPaymentQrs(status: OrderStatus): boolean {
  return status === "ready";
}

export function canMemberConfirmReceipt(order: { status: OrderStatus }): boolean {
  return order.status === "ready";
}
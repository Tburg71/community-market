import type {
  AuctionStatus,
  BidStatus,
  OrderStatus,
  QueueEntryStatus,
} from "@prisma/client";

import { formatAvailabilityDate } from "@/lib/member/browse-catalog";
import { formatPrice } from "@/lib/member/product-detail-service";
import {
  formatOrderItemQuantityLine,
  formatOrderItemTotalLine,
  orderStatusBadgeLabel,
} from "@/lib/order/order-member-display";

export function isActiveOrderStatus(status: OrderStatus): boolean {
  return status === "ordered" || status === "ready";
}

export function isPastOrderStatus(status: OrderStatus): boolean {
  return status === "picked_up" || status === "cancelled";
}

export function formatOrderDetailLine(
  items: Array<{ quantity: number; unitPriceCents: number; sizeLine: string }>,
): string {
  if (items.length === 0) return "";
  const totalCents = items.reduce(
    (sum, item) => sum + item.quantity * item.unitPriceCents,
    0,
  );
  if (items.length === 1) {
    const item = items[0];
    return `${formatOrderItemQuantityLine(item.quantity, item.sizeLine)} · ${formatOrderItemTotalLine(item.quantity * item.unitPriceCents)}`;
  }
  return `${items.length} items · ${formatOrderItemTotalLine(totalCents)}`;
}

export function formatActivityOrderPickupLine(
  status: OrderStatus,
  pickupStart: Date | null,
  pickedUpAt: Date | null,
): string {
  if (status === "picked_up" && pickedUpAt) {
    return `Picked up ${formatAvailabilityDate(pickedUpAt)}`;
  }
  if (pickupStart) {
    return `Pickup ${formatAvailabilityDate(pickupStart)}`;
  }
  return "Pickup TBD";
}

export function resolveBidDisplayStatus(input: {
  bidStatus: BidStatus;
  auctionStatus: AuctionStatus;
  bidAmountCents: number;
  currentHighCents: number | null;
  isHighBidder: boolean;
}): string {
  if (input.auctionStatus === "cancelled") {
    return "Cancelled";
  }
  switch (input.bidStatus) {
    case "won":
      return "Won";
    case "lost":
      return "Lost";
    case "withdrawn":
      return "Withdrawn";
    case "provisional":
      return "Winning";
    case "active":
      if (input.auctionStatus === "closed") {
        return input.isHighBidder ? "Won" : "Lost";
      }
      return input.isHighBidder ? "Winning" : "Outbid";
    default:
      return input.bidStatus;
  }
}

export function isActiveBidRow(input: {
  bidStatus: BidStatus;
  auctionStatus: AuctionStatus;
}): boolean {
  if (input.auctionStatus === "open") {
    return input.bidStatus === "active" || input.bidStatus === "provisional";
  }
  return false;
}

export function isPastBidRow(input: {
  bidStatus: BidStatus;
  auctionStatus: AuctionStatus;
}): boolean {
  if (isActiveBidRow(input)) {
    return false;
  }
  return (
    input.bidStatus === "won" ||
    input.bidStatus === "lost" ||
    input.bidStatus === "withdrawn" ||
    input.bidStatus === "provisional" ||
    input.bidStatus === "active" ||
    input.auctionStatus !== "open"
  );
}

export function formatBidAmountLabels(
  bidAmountCents: number,
  currentHighCents: number | null,
): { bidAmountLabel: string; currentHighLabel: string } {
  const bidAmountLabel = formatPrice(bidAmountCents) ?? "$0.00";
  const high = currentHighCents ?? bidAmountCents;
  const currentHighLabel = formatPrice(high) ?? "$0.00";
  return { bidAmountLabel, currentHighLabel };
}

export function isActiveQueueStatus(status: QueueEntryStatus): boolean {
  return status === "waiting" || status === "notified";
}

export function isPastQueueStatus(status: QueueEntryStatus): boolean {
  return (
    status === "fulfilled" || status === "cancelled" || status === "expired"
  );
}

export function queueStatusBadgeLabel(status: QueueEntryStatus): string {
  switch (status) {
    case "waiting":
      return "Waiting";
    case "notified":
      return "Notified";
    case "fulfilled":
      return "Fulfilled";
    case "cancelled":
      return "Cancelled";
    case "expired":
      return "Expired";
    default:
      return status;
  }
}

export function formatQueueTargetDateLabel(targetDate: Date | null): string {
  if (targetDate) {
    return `Target ${formatAvailabilityDate(targetDate)}`;
  }
  return "No specific date — earliest available";
}

export { orderStatusBadgeLabel };
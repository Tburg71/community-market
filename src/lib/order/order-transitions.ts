import type { OrderStatus } from "@prisma/client";

export const ORDER_MARK_PICKED_UP_BLOCKED_MESSAGE =
  "Only ready orders can be marked picked up.";

export const ORDER_TERMINAL_STATUS_MESSAGE =
  "This order can no longer be changed.";

export const ORDER_PICKED_UP_BY_BUYER_MESSAGE =
  "The buyer already confirmed this order.";

export const ORDER_NOT_OWNED_MESSAGE =
  "You can only confirm your own orders.";

export const ORDER_EDIT_SETTLED_BLOCKED_MESSAGE =
  "Settled amount can only be edited on picked-up orders.";

export function canTransitionOrderToPickedUp(status: OrderStatus): boolean {
  return status === "ready";
}

export function isOrderTerminal(status: OrderStatus): boolean {
  return status === "picked_up" || status === "cancelled";
}
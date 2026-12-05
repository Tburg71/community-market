import type { BatchStatus } from "@prisma/client";

import { isBatchCloseDue } from "./transitions";

export const BATCH_ORDERING_CLOSED_MESSAGE = "This batch has closed.";
export const BATCH_PAUSED_MESSAGE = "This batch is paused.";
export const BATCH_NOT_OPEN_YET_MESSAGE = "This batch is not open yet.";
export const BATCH_NOT_ACCEPTING_ORDERS_MESSAGE =
  "This batch is not accepting orders.";

export type BatchOrderAcceptanceInput = {
  status: BatchStatus;
  paused: boolean;
  closeAt: Date;
  now?: Date;
};

export function isBatchAcceptingOrders(input: BatchOrderAcceptanceInput): boolean {
  const now = input.now ?? new Date();
  if (input.paused) {
    return false;
  }
  if (input.status !== "open") {
    return false;
  }
  return !isBatchCloseDue(input.closeAt, now);
}

/**
 * User-facing rejection for order placement when {@link isBatchAcceptingOrders} is false.
 * Aligns with stock reservation errors.
 */
export function batchOrderRejectionMessage(
  input: BatchOrderAcceptanceInput,
): string | null {
  if (isBatchAcceptingOrders(input)) {
    return null;
  }

  const now = input.now ?? new Date();

  if (input.paused) {
    return BATCH_PAUSED_MESSAGE;
  }

  if (input.status === "open" && isBatchCloseDue(input.closeAt, now)) {
    return BATCH_ORDERING_CLOSED_MESSAGE;
  }

  if (input.status !== "open") {
    if (input.status === "scheduled" && !isBatchCloseDue(input.closeAt, now)) {
      return BATCH_NOT_OPEN_YET_MESSAGE;
    }
    if (isBatchCloseDue(input.closeAt, now)) {
      return BATCH_ORDERING_CLOSED_MESSAGE;
    }
    return BATCH_NOT_ACCEPTING_ORDERS_MESSAGE;
  }

  return BATCH_NOT_ACCEPTING_ORDERS_MESSAGE;
}
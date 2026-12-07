import type { BatchStatus } from "@prisma/client";

import {
  BATCH_CONTROL_BLOCKED_TERMINAL_MESSAGE,
  isBatchCloseDue,
  isBatchOpenDue,
  isBatchTerminal,
} from "./transitions";

const AUCTION_STOCK_RESERVE_STATUSES: BatchStatus[] = ["scheduled", "open"];

export const BATCH_ORDERING_CLOSED_MESSAGE = "This batch has closed.";
export const BATCH_PAUSED_MESSAGE = "This batch is paused.";
export const BATCH_NOT_OPEN_YET_MESSAGE = "This batch is not open yet.";
export const BATCH_NOT_OPEN_FOR_ORDERS_MESSAGE =
  "This batch is not open for orders.";
export const BATCH_NOT_ACCEPTING_ORDERS_MESSAGE =
  "This batch is not accepting orders.";

export type BatchOrderAcceptanceInput = {
  status: BatchStatus;
  paused: boolean;
  closeAt: Date;
  openAt?: Date;
  now?: Date;
};

/**
 * Coerce batch timestamps from Prisma or $queryRaw (Date or ISO-like string).
 * DB columns are TIMESTAMP WITHOUT TIME ZONE storing UTC instants.
 */
export function coerceBatchTimestamp(value: unknown): Date {
  if (value instanceof Date) {
    if (Number.isNaN(value.getTime())) {
      throw new Error("Invalid batch timestamp");
    }
    return value;
  }
  if (typeof value === "string") {
    const trimmed = value.trim();
    const hasZone = /[zZ]$|[+-]\d{2}(:?\d{2})?$/.test(trimmed);
    const isoLike = trimmed.includes("T")
      ? trimmed
      : trimmed.replace(" ", "T");
    const parsed = new Date(hasZone ? isoLike : `${isoLike}Z`);
    if (Number.isNaN(parsed.getTime())) {
      throw new Error("Invalid batch timestamp");
    }
    return parsed;
  }
  throw new Error("Invalid batch timestamp");
}

export function isBatchAcceptingOrders(
  input: BatchOrderAcceptanceInput,
): boolean {
  const now = input.now ?? new Date();
  if (input.paused) {
    return false;
  }
  if (input.status !== "open") {
    return false;
  }
  if (input.openAt && !isBatchOpenDue(input.openAt, now)) {
    return false;
  }
  return !isBatchCloseDue(input.closeAt, now);
}

/**
 * User-facing rejection for order placement when {@link isBatchAcceptingOrders} is false.
 * Status-aware: do not say "closed" when close_ts is still in the future (e.g. lifecycle
 * moved status to closed, or scheduled batch never opened).
 */
export function batchOrderRejectionMessage(
  input: BatchOrderAcceptanceInput,
): string | null {
  if (isBatchAcceptingOrders(input)) {
    return null;
  }

  const now = input.now ?? new Date();
  const closeDue = isBatchCloseDue(input.closeAt, now);

  if (input.paused) {
    return BATCH_PAUSED_MESSAGE;
  }

  if (input.status === "open") {
    if (input.openAt && !isBatchOpenDue(input.openAt, now)) {
      return BATCH_NOT_OPEN_YET_MESSAGE;
    }
    if (closeDue) {
      return BATCH_ORDERING_CLOSED_MESSAGE;
    }
    return BATCH_NOT_ACCEPTING_ORDERS_MESSAGE;
  }

  if (input.status === "scheduled") {
    if (input.openAt && !isBatchOpenDue(input.openAt, now)) {
      return BATCH_NOT_OPEN_YET_MESSAGE;
    }
    if (closeDue) {
      return BATCH_NOT_OPEN_FOR_ORDERS_MESSAGE;
    }
    return BATCH_NOT_OPEN_YET_MESSAGE;
  }

  if (input.status === "closed" || input.status === "ready") {
    if (closeDue) {
      return BATCH_ORDERING_CLOSED_MESSAGE;
    }
    return BATCH_NOT_OPEN_FOR_ORDERS_MESSAGE;
  }

  if (closeDue) {
    return BATCH_ORDERING_CLOSED_MESSAGE;
  }

  return BATCH_NOT_ACCEPTING_ORDERS_MESSAGE;
}

/**
 * Whether a batch may reserve stock when the producer opens a bid lot (UC-P-14).
 * Does not require lifecycle `open` or the order acceptance window.
 */
export function isBatchEligibleForAuctionStockReserve(
  input: BatchOrderAcceptanceInput,
): boolean {
  const now = input.now ?? new Date();
  if (input.paused) {
    return false;
  }
  if (isBatchTerminal(input.status)) {
    return false;
  }
  if (isBatchCloseDue(input.closeAt, now)) {
    return false;
  }
  return AUCTION_STOCK_RESERVE_STATUSES.includes(input.status);
}

export function batchAuctionStockReserveRejectionMessage(
  input: BatchOrderAcceptanceInput,
): string | null {
  if (isBatchEligibleForAuctionStockReserve(input)) {
    return null;
  }

  const now = input.now ?? new Date();

  if (input.paused) {
    return BATCH_PAUSED_MESSAGE;
  }
  if (isBatchTerminal(input.status)) {
    return BATCH_CONTROL_BLOCKED_TERMINAL_MESSAGE;
  }
  if (isBatchCloseDue(input.closeAt, now)) {
    return BATCH_ORDERING_CLOSED_MESSAGE;
  }
  if (input.status === "closed" || input.status === "ready") {
    return BATCH_NOT_OPEN_FOR_ORDERS_MESSAGE;
  }

  return BATCH_NOT_ACCEPTING_ORDERS_MESSAGE;
}

export function batchOrderAcceptanceFromLockedRow(input: {
  status: string;
  paused: boolean;
  close_ts: unknown;
  open_ts: unknown;
  now?: Date;
}): BatchOrderAcceptanceInput {
  return {
    status: input.status as BatchStatus,
    paused: input.paused,
    closeAt: coerceBatchTimestamp(input.close_ts),
    openAt: coerceBatchTimestamp(input.open_ts),
    now: input.now,
  };
}
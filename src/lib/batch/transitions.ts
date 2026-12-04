import type { BatchStatus } from "@prisma/client";

export const BATCH_MARK_READY_SOURCE_STATUSES: BatchStatus[] = ["open", "closed"];

export const BATCH_MARK_READY_BLOCKED_MESSAGE =
  "This batch cannot be marked ready in its current state.";

export const BATCH_MARK_READY_CANCELLED_MESSAGE =
  "Cancelled batches cannot be marked ready.";

export function isBatchOpenDue(openAt: Date, now: Date): boolean {
  return openAt.getTime() <= now.getTime();
}

export function isBatchCloseDue(closeAt: Date, now: Date): boolean {
  return closeAt.getTime() <= now.getTime();
}

export function canMarkBatchReady(status: BatchStatus): boolean {
  return BATCH_MARK_READY_SOURCE_STATUSES.includes(status);
}

export const BATCH_TERMINAL_STATUSES: BatchStatus[] = ["cancelled", "picked_up"];

export const BATCH_CANCELLABLE_STATUSES: BatchStatus[] = [
  "scheduled",
  "open",
  "closed",
  "ready",
];

export const BATCH_CONTROL_BLOCKED_TERMINAL_MESSAGE =
  "This batch can no longer be changed.";

export function isBatchTerminal(status: BatchStatus): boolean {
  return BATCH_TERMINAL_STATUSES.includes(status);
}

export function canCancelBatch(status: BatchStatus): boolean {
  return BATCH_CANCELLABLE_STATUSES.includes(status);
}

export function cancelBatchErrorForStatus(status: BatchStatus): string | null {
  if (canCancelBatch(status)) {
    return null;
  }
  if (status === "cancelled") {
    return "This batch is already cancelled.";
  }
  if (status === "picked_up") {
    return "Completed batches cannot be cancelled.";
  }
  return BATCH_CONTROL_BLOCKED_TERMINAL_MESSAGE;
}

export function canPauseBatch(status: BatchStatus): boolean {
  return !isBatchTerminal(status);
}

export function pauseBatchErrorForStatus(status: BatchStatus): string | null {
  if (canPauseBatch(status)) {
    return null;
  }
  return cancelBatchErrorForStatus(status) ?? BATCH_CONTROL_BLOCKED_TERMINAL_MESSAGE;
}

export function canCloseBatchEarly(
  status: BatchStatus,
  closeAt: Date,
  now: Date,
): boolean {
  return status === "open" && closeAt.getTime() > now.getTime();
}

export function closeBatchEarlyErrorForStatus(
  status: BatchStatus,
  closeAt: Date,
  now: Date,
): string | null {
  if (status === "closed" || status === "ready") {
    return "This batch has already closed.";
  }
  if (!canCloseBatchEarly(status, closeAt, now)) {
    if (status !== "open") {
      return "Only open batches can be closed early.";
    }
    return "This batch has already closed.";
  }
  return null;
}

export function markBatchReadyErrorForStatus(status: BatchStatus): string | null {
  if (status === "ready") {
    return null;
  }
  if (status === "picked_up") {
    return "This batch is already complete.";
  }
  if (status === "open" || status === "closed") {
    return null;
  }
  if (status === "cancelled") {
    return BATCH_MARK_READY_CANCELLED_MESSAGE;
  }
  if (status === "scheduled") {
    return "Open the batch before marking it ready.";
  }
  return BATCH_MARK_READY_BLOCKED_MESSAGE;
}
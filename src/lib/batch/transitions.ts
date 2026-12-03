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
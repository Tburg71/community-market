import type { BatchStatus } from "@prisma/client";

/** Batch statuses that count as "active" for pickup-location delete guards (§5.10). */
export const ACTIVE_BATCH_STATUSES: BatchStatus[] = [
  "scheduled",
  "open",
  "closed",
  "ready",
];

export function isActiveBatchStatus(status: BatchStatus): boolean {
  return ACTIVE_BATCH_STATUSES.includes(status);
}
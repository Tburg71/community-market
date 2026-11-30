import type { BatchStatus } from "@prisma/client";

/** Batch statuses that block product delete (§6.4). */
export const PRODUCT_DELETE_BLOCKING_STATUSES: BatchStatus[] = [
  "scheduled",
  "open",
  "closed",
  "ready",
];

export function isProductDeleteBlockingStatus(status: BatchStatus): boolean {
  return PRODUCT_DELETE_BLOCKING_STATUSES.includes(status);
}
export function formatBatchStatusWord(status: string): string {
  return status.replace(/_/g, " ");
}

/** Producer-facing status line, e.g. "open · Paused" (capitalize in UI). */
export function producerBatchStatusLine(status: string, paused: boolean): string {
  const word = formatBatchStatusWord(status);
  if (paused && status !== "cancelled" && status !== "picked_up") {
    return `${word} · Paused`;
  }
  return word;
}

export function isBatchPauseVisible(status: string, paused: boolean): boolean {
  return (
    paused && status !== "cancelled" && status !== "picked_up"
  );
}

export type ProductBatchListRow = {
  id: string;
  status: string;
  paused: boolean;
  openAt: Date;
};

/** Collapsed batch rows on producer product detail before expanding. */
export const PRODUCER_PRODUCT_BATCH_LIST_INITIAL_VISIBLE = 20;

/** Paused (actionable) batches first, then by openAt ascending. */
export function sortProductBatchListRows<T extends ProductBatchListRow>(
  rows: T[],
  limit?: number,
): T[] {
  const sorted = [...rows].sort((a, b) => {
    const aPaused = isBatchPauseVisible(a.status, a.paused) ? 1 : 0;
    const bPaused = isBatchPauseVisible(b.status, b.paused) ? 1 : 0;
    if (aPaused !== bPaused) {
      return bPaused - aPaused;
    }
    return a.openAt.getTime() - b.openAt.getTime();
  });
  if (limit === undefined) {
    return sorted;
  }
  return sorted.slice(0, limit);
}
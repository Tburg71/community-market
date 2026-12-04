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
import type { SmsMarketingKind } from "@prisma/client";

export type MarketingSendCounts = {
  marketingSentToday: number;
  keywordAlertsSentToday: number;
};

export type MarketingLimits = {
  marketingPerDay: number;
  keywordPerDay: number;
};

/** Whether an individual marketing SMS should be replaced by digest queuing. */
export function shouldQueueMarketingDigest(
  counts: MarketingSendCounts,
  limits: MarketingLimits,
  kind: SmsMarketingKind,
): boolean {
  if (counts.marketingSentToday >= limits.marketingPerDay) {
    return true;
  }
  if (kind === "keyword_alert" && counts.keywordAlertsSentToday >= limits.keywordPerDay) {
    return true;
  }
  return false;
}
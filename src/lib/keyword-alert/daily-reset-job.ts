import { prisma } from "@/lib/db";

const MS_7_DAYS = 7 * 86_400_000;

export type KeywordAlertDailyResetResult = {
  /** Stale digest rows removed (housekeeping). */
  staleDigestItemsRemoved: number;
  /**
   * Per-member keyword/marketing daily caps are derived from `SmsMessage` rows
   * in the member's local calendar day (UC-S-17); no separate counter table.
   */
  rateLimitCountersReset: "implicit_via_sms_message_calendar_day";
};

/** UC-S-17 — daily keyword rate-limit window rollover + digest cleanup. */
export async function runKeywordAlertDailyResetJob(
  now: Date = new Date(),
): Promise<KeywordAlertDailyResetResult> {
  const cutoff = new Date(now.getTime() - MS_7_DAYS);
  const removed = await prisma.smsMarketingDigestItem.deleteMany({
    where: {
      includedInDigestAt: null,
      createdAt: { lt: cutoff },
    },
  });

  return {
    staleDigestItemsRemoved: removed.count,
    rateLimitCountersReset: "implicit_via_sms_message_calendar_day",
  };
}
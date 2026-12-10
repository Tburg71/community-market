import type { PrismaClient } from "@prisma/client";

import { localDateKeyInTimeZone, localDayUtcRange } from "@/lib/sms/member-local-time";

/** Counts sent marketing SMS for the member's current local calendar day. */
export async function loadMarketingSendCounts(
  prisma: PrismaClient,
  input: {
    personId: string;
    timeZone: string;
    now: Date;
  },
): Promise<{ marketingSentToday: number; keywordAlertsSentToday: number }> {
  const dateKey = localDateKeyInTimeZone(input.timeZone, input.now);
  const { start, end } = localDayUtcRange(input.timeZone, dateKey);

  const rows = await prisma.smsMessage.groupBy({
    by: ["marketingKind"],
    where: {
      personId: input.personId,
      direction: "outbound",
      category: "marketing",
      status: { in: ["sent", "delivered"] },
      sentAt: { gte: start, lte: end },
    },
    _count: { _all: true },
  });

  let marketingSentToday = 0;
  let keywordAlertsSentToday = 0;
  for (const row of rows) {
    marketingSentToday += row._count._all;
    if (row.marketingKind === "keyword_alert") {
      keywordAlertsSentToday += row._count._all;
    }
  }

  return { marketingSentToday, keywordAlertsSentToday };
}
import type { PrismaClient } from "@prisma/client";

import { KEYWORD_ALERT_SMS_TEMPLATE_KEYS } from "@/lib/keyword-alert/constants";

const MS_30_DAYS = 30 * 86_400_000;

export type KeywordMatchRow = {
  sentAt: string;
  summary: string;
};

/** Matches in the last 30 days attributed via SMS body containing the keyword. */
export async function countKeywordMatchesLast30Days(
  prisma: PrismaClient,
  input: { personId: string; keyword: string; now?: Date },
): Promise<number> {
  const now = input.now ?? new Date();
  const since = new Date(now.getTime() - MS_30_DAYS);
  const needle = input.keyword.toLowerCase();

  const rows = await prisma.smsMessage.findMany({
    where: {
      personId: input.personId,
      direction: "outbound",
      category: "marketing",
      marketingKind: "keyword_alert",
      templateKey: { in: [...KEYWORD_ALERT_SMS_TEMPLATE_KEYS] },
      status: { in: ["sent", "delivered"] },
      sentAt: { gte: since, lte: now },
    },
    select: { body: true },
  });

  return rows.filter((row) => row.body.toLowerCase().includes(needle)).length;
}

export async function listRecentKeywordMatches(
  prisma: PrismaClient,
  input: { personId: string; keyword: string; limit?: number; now?: Date },
): Promise<KeywordMatchRow[]> {
  const now = input.now ?? new Date();
  const since = new Date(now.getTime() - MS_30_DAYS);
  const needle = input.keyword.toLowerCase();
  const limit = input.limit ?? 10;

  const rows = await prisma.smsMessage.findMany({
    where: {
      personId: input.personId,
      direction: "outbound",
      category: "marketing",
      marketingKind: "keyword_alert",
      templateKey: { in: [...KEYWORD_ALERT_SMS_TEMPLATE_KEYS] },
      status: { in: ["sent", "delivered"] },
      sentAt: { gte: since, lte: now },
    },
    orderBy: { sentAt: "desc" },
    take: 50,
    select: { body: true, sentAt: true },
  });

  return rows
    .filter((row) => row.body.toLowerCase().includes(needle))
    .slice(0, limit)
    .map((row) => ({
      sentAt: row.sentAt?.toISOString() ?? now.toISOString(),
      summary: truncate(row.body, 120),
    }));
}

function truncate(text: string, max: number): string {
  if (text.length <= max) return text;
  return `${text.slice(0, max - 1)}…`;
}
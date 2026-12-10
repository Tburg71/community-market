import type { SmsMarketingKind } from "@prisma/client";

import { prisma } from "@/lib/db";
import { renderKeywordDigestBody, renderMarketingDigestBody } from "@/lib/sms/templates";
import { deliverOutboundSms } from "@/lib/sms/deliver";

export async function queueMarketingDigestItem(input: {
  personId: string;
  summary: string;
  deepLink?: string;
}): Promise<void> {
  await prisma.smsMarketingDigestItem.create({
    data: {
      personId: input.personId,
      summary: input.summary,
      deepLink: input.deepLink,
    },
  });
}

/** Sends one digest SMS for all pending digest items and marks them flushed. */
export async function flushMarketingDigest(input: {
  personId: string;
  phone: string;
  digestKind: "keyword" | "general";
  marketingKind: SmsMarketingKind;
  now?: Date;
}): Promise<void> {
  const pending = await prisma.smsMarketingDigestItem.findMany({
    where: { personId: input.personId, includedInDigestAt: null },
    orderBy: { createdAt: "asc" },
  });
  if (pending.length === 0) return;

  const summaries = pending.map((row) => row.summary);
  const body =
    input.digestKind === "keyword"
      ? renderKeywordDigestBody({
          count: pending.length,
          summaries,
          link: pending.find((p) => p.deepLink)?.deepLink ?? undefined,
        })
      : renderMarketingDigestBody({
          count: pending.length,
          summaries,
          link: pending.find((p) => p.deepLink)?.deepLink ?? undefined,
        });

  const flushedAt = input.now ?? new Date();
  const result = await deliverOutboundSms({
    personId: input.personId,
    to: input.phone,
    body,
    category: "marketing",
    marketingKind: input.marketingKind,
    templateKey: "keyword_digest",
    now: flushedAt,
  });

  if (result.outcome === "sent" || result.outcome === "deferred") {
    await prisma.smsMarketingDigestItem.updateMany({
      where: { id: { in: pending.map((p) => p.id) } },
      data: { includedInDigestAt: flushedAt },
    });
  }
}
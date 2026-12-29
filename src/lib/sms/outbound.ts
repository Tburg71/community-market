import type { SmsMarketingKind } from "@prisma/client";

import { prisma } from "@/lib/db";
import { flushMarketingDigest, queueMarketingDigestItem } from "@/lib/sms/digest";
import { deliverOutboundSms } from "@/lib/sms/deliver";
import { loadMarketingSendCounts } from "@/lib/sms/marketing-counts";
import { shouldQueueMarketingDigest } from "@/lib/sms/rate-limits";

export type SendTransactionalSmsInput = {
  to: string;
  body: string;
  personId?: string;
  templateKey?: string;
};

export async function sendTransactionalSms(
  input: SendTransactionalSmsInput,
): Promise<void> {
  await deliverOutboundSms({
    personId: input.personId,
    to: input.to,
    body: input.body,
    category: "transactional",
    templateKey: input.templateKey,
  });
}

export type SendMarketingSmsInput = {
  personId: string;
  to: string;
  body: string;
  marketingKind: SmsMarketingKind;
  templateKey?: string;
  digestSummary: string;
  digestDeepLink?: string;
  now?: Date;
};

export type SendMarketingSmsOutcome = "sent" | "digest" | "deferred" | "failed";

export async function sendMarketingSms(
  input: SendMarketingSmsInput,
): Promise<SendMarketingSmsOutcome> {
  const now = input.now ?? new Date();
  const person = await prisma.person.findUnique({
    where: { id: input.personId },
    select: {
      smsOptIn: true,
      timezone: true,
      smsQuietHoursStart: true,
      smsQuietHoursEnd: true,
    },
  });
  if (!person || person.smsOptIn === false) {
    return "failed";
  }

  const config = await prisma.systemConfig.findUnique({ where: { id: 1 } });
  const limits = {
    marketingPerDay: config?.marketingSmsLimitPerDay ?? 10,
    keywordPerDay: config?.keywordRateLimitPerDay ?? 5,
  };

  const counts = await loadMarketingSendCounts(prisma, {
    personId: input.personId,
    timeZone: person.timezone,
    now,
  });

  if (
    shouldQueueMarketingDigest(counts, limits, input.marketingKind)
  ) {
    await queueMarketingDigestItem({
      personId: input.personId,
      summary: input.digestSummary,
      deepLink: input.digestDeepLink,
    });
    await flushMarketingDigest({
      personId: input.personId,
      phone: input.to,
      digestKind:
        input.marketingKind === "keyword_alert" ? "keyword" : "general",
      marketingKind:
        input.marketingKind === "keyword_alert" ? "digest" : "digest",
      now,
    });
    return "digest";
  }

  const result = await deliverOutboundSms({
    personId: input.personId,
    to: input.to,
    body: input.body,
    category: "marketing",
    marketingKind: input.marketingKind,
    templateKey: input.templateKey,
    now,
  });

  if (result.outcome === "deferred") return "deferred";
  if (result.outcome === "failed") return "failed";
  return "sent";
}
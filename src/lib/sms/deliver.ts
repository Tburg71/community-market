import type { SmsCategory, SmsMarketingKind } from "@prisma/client";

import { prisma } from "@/lib/db";
import {
  scheduledAfterQuietHours,
  shouldDeferForQuietHours,
} from "@/lib/sms/quiet-hours";
import { reportServerMessage } from "@/lib/observability/report-server-error";
import { sendViaTwilio } from "@/lib/sms/twilio-transport";

export type DeliverOutboundSmsInput = {
  personId?: string;
  to: string;
  body: string;
  category: SmsCategory;
  marketingKind?: SmsMarketingKind;
  templateKey?: string;
  bypassQuietHours?: boolean;
  now?: Date;
};

export type DeliverOutboundSmsResult =
  | { outcome: "sent"; messageId: string }
  | { outcome: "deferred"; messageId: string; scheduledFor: Date }
  | { outcome: "failed"; messageId: string; errorMessage: string };

async function loadQuietHours(personId?: string) {
  if (!personId) return null;
  return prisma.person.findUnique({
    where: { id: personId },
    select: {
      timezone: true,
      smsQuietHoursStart: true,
      smsQuietHoursEnd: true,
    },
  });
}

/** Persists `SmsMessage`, applies quiet hours, and sends (or defers) via Twilio. */
export async function deliverOutboundSms(
  input: DeliverOutboundSmsInput,
): Promise<DeliverOutboundSmsResult> {
  const now = input.now ?? new Date();
  const quiet = await loadQuietHours(input.personId);

  if (
    !input.bypassQuietHours &&
    quiet &&
    shouldDeferForQuietHours(
      {
        timeZone: quiet.timezone,
        quietStartHour: quiet.smsQuietHoursStart,
        quietEndHour: quiet.smsQuietHoursEnd,
      },
      now,
    )
  ) {
    const scheduledFor = scheduledAfterQuietHours(
      {
        timeZone: quiet.timezone,
        quietStartHour: quiet.smsQuietHoursStart,
        quietEndHour: quiet.smsQuietHoursEnd,
      },
      now,
    );
    const row = await prisma.smsMessage.create({
      data: {
        personId: input.personId,
        phoneE164: input.to,
        direction: "outbound",
        category: input.category,
        marketingKind: input.marketingKind,
        templateKey: input.templateKey,
        body: input.body,
        status: "deferred",
        scheduledFor,
      },
    });
    return { outcome: "deferred", messageId: row.id, scheduledFor };
  }

  const row = await prisma.smsMessage.create({
    data: {
      personId: input.personId,
      phoneE164: input.to,
      direction: "outbound",
      category: input.category,
      marketingKind: input.marketingKind,
      templateKey: input.templateKey,
      body: input.body,
      status: "queued",
    },
  });

  const sendResult = await sendViaTwilio({
    to: input.to,
    body: input.body,
    templateKey: input.templateKey,
  });
  if (!sendResult.ok) {
    await prisma.smsMessage.update({
      where: { id: row.id },
      data: {
        status: "failed",
        errorMessage: sendResult.errorMessage,
      },
    });
    reportServerMessage("outbound_sms_send_failed", "warning", {
      subsystem: "sms",
      category: input.category,
      templateKey: input.templateKey ?? "unknown",
      messageId: row.id,
    });
    return {
      outcome: "failed",
      messageId: row.id,
      errorMessage: sendResult.errorMessage,
    };
  }

  const sentAt = new Date();
  await prisma.smsMessage.update({
    where: { id: row.id },
    data: {
      status: "sent",
      providerSid: sendResult.providerSid,
      sentAt,
    },
  });

  return { outcome: "sent", messageId: row.id };
}

/** Delivers a previously deferred outbound row (used by cron). */
export async function deliverDeferredSmsMessage(messageId: string): Promise<void> {
  const row = await prisma.smsMessage.findUnique({ where: { id: messageId } });
  if (!row || row.status !== "deferred") return;

  const sendResult = await sendViaTwilio({
    to: row.phoneE164,
    body: row.body,
    templateKey: row.templateKey ?? undefined,
  });
  if (!sendResult.ok) {
    await prisma.smsMessage.update({
      where: { id: row.id },
      data: { status: "failed", errorMessage: sendResult.errorMessage },
    });
    reportServerMessage("deferred_sms_send_failed", "warning", {
      subsystem: "sms",
      messageId: row.id,
      category: row.category ?? "unknown",
      templateKey: row.templateKey ?? "unknown",
    });
    return;
  }

  await prisma.smsMessage.update({
    where: { id: row.id },
    data: {
      status: "sent",
      providerSid: sendResult.providerSid,
      sentAt: new Date(),
      scheduledFor: null,
    },
  });
}

export async function logInboundSms(input: {
  personId?: string;
  phoneE164: string;
  body: string;
  providerSid?: string;
}): Promise<string> {
  const row = await prisma.smsMessage.create({
    data: {
      personId: input.personId,
      phoneE164: input.phoneE164,
      direction: "inbound",
      body: input.body,
      status: "delivered",
      providerSid: input.providerSid,
      sentAt: new Date(),
    },
  });
  return row.id;
}
import { prisma } from "@/lib/db";
import { resolveAppBaseUrl } from "@/lib/sms/app-base-url";
import { deliverOutboundSms, logInboundSms } from "@/lib/sms/deliver";

export type ComplianceKeyword = "STOP" | "HELP" | "START";

const STOP_ALIASES = new Set([
  "STOP",
  "STOPALL",
  "UNSUBSCRIBE",
  "CANCEL",
  "END",
  "QUIT",
]);

/** Maps inbound SMS body to a carrier compliance keyword, if any. */
export function parseComplianceKeyword(body: string): ComplianceKeyword | null {
  const normalized = body.trim().toUpperCase().replace(/\s+/g, "");
  if (STOP_ALIASES.has(normalized)) return "STOP";
  if (normalized === "HELP" || normalized === "INFO") return "HELP";
  if (normalized === "START" || normalized === "UNSTOP" || normalized === "YES") {
    return "START";
  }
  return null;
}

function helpReplyBody(): string {
  const appLink = resolveAppBaseUrl();
  const contact =
    process.env.SMS_HELP_CONTACT_PHONE?.trim() ||
    process.env.FOUNDER_PHONE?.trim() ||
    "the community founder";
  return `Community Market: order and pickup help at ${appLink}. Questions? Contact ${contact}. Reply STOP to opt out of marketing texts.`;
}

function startReplyBody(): string {
  return `You are resubscribed to Community Market marketing texts. Reply STOP to opt out. ${resolveAppBaseUrl()}`;
}

function stopReplyBody(): string {
  return "You have opted out of marketing texts. You may still receive order and pickup updates.";
}

export type HandleInboundComplianceResult = {
  handled: boolean;
  keyword?: ComplianceKeyword;
  replyBody?: string;
};

/** Applies STOP/HELP/START side effects and returns an optional Twilio reply body. */
export async function handleInboundComplianceSms(input: {
  fromPhone: string;
  body: string;
  providerSid?: string;
}): Promise<HandleInboundComplianceResult> {
  const keyword = parseComplianceKeyword(input.body);
  if (!keyword) {
    await logInboundSms({
      phoneE164: input.fromPhone,
      body: input.body,
      providerSid: input.providerSid,
    });
    return { handled: false };
  }

  const person = await prisma.person.findUnique({
    where: { phoneE164: input.fromPhone },
    select: { id: true },
  });

  await logInboundSms({
    personId: person?.id,
    phoneE164: input.fromPhone,
    body: input.body,
    providerSid: input.providerSid,
  });

  if (keyword === "STOP" && person) {
    await prisma.person.update({
      where: { id: person.id },
      data: { smsOptIn: false },
    });
  }
  if (keyword === "START" && person) {
    await prisma.person.update({
      where: { id: person.id },
      data: { smsOptIn: true },
    });
  }

  const replyBody =
    keyword === "STOP"
      ? stopReplyBody()
      : keyword === "HELP"
        ? helpReplyBody()
        : startReplyBody();

  await deliverOutboundSms({
    personId: person?.id,
    to: input.fromPhone,
    body: replyBody,
    category: "compliance",
    templateKey: `compliance_${keyword.toLowerCase()}`,
    bypassQuietHours: true,
  });

  return { handled: true, keyword, replyBody };
}
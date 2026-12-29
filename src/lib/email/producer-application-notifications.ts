import { sendTransactionalEmail } from "@/lib/email/send-transactional";
import { resolveAppBaseUrl } from "@/lib/sms/app-base-url";
import {
  dispatchProducerApplicationApprovedNotification as dispatchApprovedSms,
  dispatchProducerApplicationDeniedNotification as dispatchDeniedSms,
} from "@/lib/sms/producer-application-notifications";

const EMAIL_KEYS = {
  approved: "producer_application_approved_email",
  denied: "producer_application_denied_email",
} as const;

export async function dispatchProducerApplicationApprovedEmail(input: {
  applicantId: string;
  email: string;
}): Promise<void> {
  const link = `${resolveAppBaseUrl()}/producer`;
  const text = `Welcome! Your producer application was approved. Sign in to set up your store: ${link}`;
  await sendTransactionalEmail({
    to: input.email,
    subject: "Your producer application was approved",
    text,
    templateKey: EMAIL_KEYS.approved,
  });
  await dispatchApprovedSms({ applicantId: input.applicantId });
}

export async function dispatchProducerApplicationDeniedEmail(input: {
  applicantId: string;
  email: string;
  reason: string;
}): Promise<void> {
  const founderEmail =
    process.env.FOUNDER_EMAIL?.trim() ?? "founder@community-market.test";
  const feedbackLink = `${resolveAppBaseUrl()}/feedback`;
  const reason = input.reason.trim() || "not specified";
  const text = [
    `Your producer application was not approved.`,
    ``,
    `Reason: ${reason}`,
    ``,
    `To appeal, reply to the founder at ${founderEmail} or share context on the Feedback board (${feedbackLink}) and note that it is an appeal.`,
  ].join("\n");

  await sendTransactionalEmail({
    to: input.email,
    subject: "Update on your producer application",
    text,
    templateKey: EMAIL_KEYS.denied,
  });
  await dispatchDeniedSms({ applicantId: input.applicantId, reason });
}
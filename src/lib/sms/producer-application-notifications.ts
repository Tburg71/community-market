import { loadTransactionalSmsTarget } from "@/lib/sms/person-phone";
import { sendTransactionalSms } from "@/lib/sms/send-transactional";
import {
  renderProducerApplicationApprovedBody,
  renderProducerApplicationDeniedBody,
} from "@/lib/sms/templates";
import { SMS_TEMPLATE_KEYS } from "@/lib/sms/templates/keys";

/** §8.2 — called from admin producer application decision (T8.2). */
export async function dispatchProducerApplicationApprovedNotification(input: {
  applicantId: string;
}): Promise<void> {
  const target = await loadTransactionalSmsTarget(input.applicantId);
  if (!target) return;

  const body = renderProducerApplicationApprovedBody({});
  await sendTransactionalSms({
    to: target.phone,
    personId: target.personId,
    templateKey: SMS_TEMPLATE_KEYS.producerApplicationApproved,
    body,
  });
}

export async function dispatchProducerApplicationDeniedNotification(input: {
  applicantId: string;
  reason: string;
}): Promise<void> {
  const target = await loadTransactionalSmsTarget(input.applicantId);
  if (!target) return;

  const body = renderProducerApplicationDeniedBody({ reason: input.reason });
  await sendTransactionalSms({
    to: target.phone,
    personId: target.personId,
    templateKey: SMS_TEMPLATE_KEYS.producerApplicationDenied,
    body,
  });
}
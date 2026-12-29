import { loadTransactionalSmsTarget } from "@/lib/sms/person-phone";
import { sendTransactionalSms } from "@/lib/sms/send-transactional";
import {
  renderPlanExpiredBody,
  renderPlanExpiringSoonBody,
  renderPlanUpdatedBody,
  renderProducerCapLifoPauseBody,
} from "@/lib/sms/templates";
import { SMS_TEMPLATE_KEYS } from "@/lib/sms/templates/keys";

export async function dispatchPlanExpiringSoonNotification(input: {
  producerId: string;
  paidThrough: Date;
}): Promise<void> {
  const target = await loadTransactionalSmsTarget(input.producerId);
  if (!target) return;

  const body = renderPlanExpiringSoonBody({ expiryDate: input.paidThrough });
  await sendTransactionalSms({
    to: target.phone,
    personId: target.personId,
    templateKey: SMS_TEMPLATE_KEYS.planExpiringSoon,
    body,
  });
}

export async function dispatchPlanExpiredNotification(input: {
  producerId: string;
}): Promise<void> {
  const target = await loadTransactionalSmsTarget(input.producerId);
  if (!target) return;

  const body = renderPlanExpiredBody({});
  await sendTransactionalSms({
    to: target.phone,
    personId: target.personId,
    templateKey: SMS_TEMPLATE_KEYS.planExpired,
    body,
  });
}

export async function dispatchProducerCapLifoNotification(input: {
  producerId: string;
  pausedCount: number;
  freeActiveLimit: number;
}): Promise<void> {
  const target = await loadTransactionalSmsTarget(input.producerId);
  if (!target) return;

  const body = renderProducerCapLifoPauseBody({
    pausedCount: input.pausedCount,
    freeActiveLimit: input.freeActiveLimit,
  });
  await sendTransactionalSms({
    to: target.phone,
    personId: target.personId,
    templateKey: SMS_TEMPLATE_KEYS.producerCapLifoPause,
    body,
  });
}

export async function dispatchPlanUpdatedNotification(input: {
  producerId: string;
  summary: string;
}): Promise<void> {
  const target = await loadTransactionalSmsTarget(input.producerId);
  if (!target) return;

  const body = renderPlanUpdatedBody({ summary: input.summary });
  await sendTransactionalSms({
    to: target.phone,
    personId: target.personId,
    templateKey: SMS_TEMPLATE_KEYS.planUpdated,
    body,
  });
}
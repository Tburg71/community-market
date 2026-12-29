import { formatAvailabilityDate } from "@/lib/member/browse-catalog";
import { loadTransactionalSmsTarget } from "@/lib/sms/person-phone";
import { sendTransactionalSms } from "@/lib/sms/send-transactional";
import {
  renderQueueJoinedBody,
  renderQueuePromotedBody,
} from "@/lib/sms/templates";
import { SMS_TEMPLATE_KEYS } from "@/lib/sms/templates/keys";

export async function dispatchQueueJoinedNotification(input: {
  memberId: string;
  productName: string;
  position: number;
  queueEntryId: string;
}): Promise<void> {
  const target = await loadTransactionalSmsTarget(input.memberId);
  if (!target) return;

  const body = renderQueueJoinedBody({
    position: input.position,
    productName: input.productName,
    queueEntryId: input.queueEntryId,
  });
  await sendTransactionalSms({
    to: target.phone,
    personId: target.personId,
    templateKey: SMS_TEMPLATE_KEYS.queueJoined,
    body,
  });
}

export async function dispatchQueuePromotedNotification(input: {
  memberId: string;
  productName: string;
  producerName: string;
  readyAt: Date | null;
  orderId: string;
}): Promise<void> {
  const target = await loadTransactionalSmsTarget(input.memberId);
  if (!target) return;

  const dateLabel = input.readyAt
    ? formatAvailabilityDate(input.readyAt)
    : "soon";
  const body = renderQueuePromotedBody({
    productName: input.productName,
    producerName: input.producerName,
    readyLabel: dateLabel,
    orderId: input.orderId,
  });
  await sendTransactionalSms({
    to: target.phone,
    personId: target.personId,
    templateKey: SMS_TEMPLATE_KEYS.queuePromoted,
    body,
  });
}

export async function dispatchQueueExpiredNotification(input: {
  memberId: string;
  productName: string;
  targetDateLabel: string;
}): Promise<void> {
  const target = await loadTransactionalSmsTarget(input.memberId);
  if (!target) return;

  const body = `Your queue spot for ${input.productName} (${input.targetDateLabel}) expired after 30 days with no matching batch. You can join again from the product page.`;
  await sendTransactionalSms({
    to: target.phone,
    personId: target.personId,
    templateKey: SMS_TEMPLATE_KEYS.queueExpired,
    body,
  });
}
import { formatAvailabilityDate } from "@/lib/member/browse-catalog";
import { resolveAppBaseUrl } from "@/lib/sms/app-base-url";
import { loadTransactionalSmsTarget } from "@/lib/sms/person-phone";
import { sendTransactionalSms } from "@/lib/sms/send-transactional";

export async function dispatchQueueJoinedNotification(input: {
  memberId: string;
  productName: string;
  position: number;
  queueEntryId: string;
}): Promise<void> {
  const target = await loadTransactionalSmsTarget(input.memberId);
  if (!target) return;

  const link = `${resolveAppBaseUrl()}/queue/${input.queueEntryId}`;
  const body = `You're #${input.position} in line for ${input.productName}. We'll text you when it's ready. ${link}`;
  await sendTransactionalSms({
    to: target.phone,
    personId: target.personId,
    templateKey: "queue_joined",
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
  const link = `${resolveAppBaseUrl()}/order/${input.orderId}`;
  const body = `Your queue entry was promoted to an order! ${input.productName} from ${input.producerName}, ready ${dateLabel}. ${link}`;
  await sendTransactionalSms({
    to: target.phone,
    personId: target.personId,
    templateKey: "queue_promoted",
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
    templateKey: "queue_expired",
    body,
  });
}
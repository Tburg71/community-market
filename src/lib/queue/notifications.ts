import { prisma } from "@/lib/db";
import { formatAvailabilityDate } from "@/lib/member/browse-catalog";
import { resolveAppBaseUrl } from "@/lib/sms/app-base-url";
import { sendTransactionalSms } from "@/lib/sms/send-transactional";

async function loadPersonPhone(personId: string): Promise<string | null> {
  const row = await prisma.person.findUnique({
    where: { id: personId },
    select: { phoneE164: true, smsOptIn: true },
  });
  if (!row?.phoneE164?.trim() || row.smsOptIn === false) {
    return null;
  }
  return row.phoneE164.trim();
}

export async function dispatchQueueJoinedNotification(input: {
  memberId: string;
  productName: string;
  position: number;
  queueEntryId: string;
}): Promise<void> {
  const phone = await loadPersonPhone(input.memberId);
  if (!phone) return;

  const link = `${resolveAppBaseUrl()}/queue/${input.queueEntryId}`;
  const body = `You're #${input.position} in line for ${input.productName}. We'll text you when it's ready. ${link}`;
  await sendTransactionalSms({ to: phone, body });
}

export async function dispatchQueuePromotedNotification(input: {
  memberId: string;
  productName: string;
  producerName: string;
  readyAt: Date | null;
  orderId: string;
}): Promise<void> {
  const phone = await loadPersonPhone(input.memberId);
  if (!phone) return;

  const dateLabel = input.readyAt
    ? formatAvailabilityDate(input.readyAt)
    : "soon";
  const link = `${resolveAppBaseUrl()}/order/${input.orderId}`;
  const body = `Your queue entry was promoted to an order! ${input.productName} from ${input.producerName}, ready ${dateLabel}. ${link}`;
  await sendTransactionalSms({ to: phone, body });
}

export async function dispatchQueueExpiredNotification(input: {
  memberId: string;
  productName: string;
  targetDateLabel: string;
}): Promise<void> {
  const phone = await loadPersonPhone(input.memberId);
  if (!phone) return;

  const body = `Your queue spot for ${input.productName} (${input.targetDateLabel}) expired after 30 days with no matching batch. You can join again from the product page.`;
  await sendTransactionalSms({ to: phone, body });
}
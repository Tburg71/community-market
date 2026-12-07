import { prisma } from "@/lib/db";
import { resolveAppBaseUrl } from "@/lib/sms/app-base-url";
import { sendTransactionalSms } from "@/lib/sms/send-transactional";

import { formatBidMoney } from "@/lib/bid/types";

function formatHours(hours: number): string {
  return hours === 1 ? "1h" : `${hours}h`;
}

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

/** §8.2 — bid closed provisional winner. */
export async function notifyProvisionalBidWinner(input: {
  memberId: string;
  bidId: string;
  productName: string;
  amountCents: number;
  confirmWindowHours: number;
}): Promise<void> {
  const phone = await loadPersonPhone(input.memberId);
  if (!phone) return;

  const link = `${resolveAppBaseUrl()}/bid/${input.bidId}`;
  const amount = formatBidMoney(input.amountCents);
  const windowLabel = formatHours(input.confirmWindowHours);
  const body = `You won the bid for ${input.productName} at ${amount}! Confirm within ${windowLabel}: ${link}`;
  await sendTransactionalSms({ to: phone, body });
}

/** §8.2 — previous winner lapsed; next bidder is provisional. */
export async function notifyNextProvisionalBidWinner(input: {
  memberId: string;
  bidId: string;
  productName: string;
  amountCents: number;
  confirmWindowHours: number;
}): Promise<void> {
  const phone = await loadPersonPhone(input.memberId);
  if (!phone) return;

  const link = `${resolveAppBaseUrl()}/bid/${input.bidId}`;
  const amount = formatBidMoney(input.amountCents);
  const windowLabel = formatHours(input.confirmWindowHours);
  const body = `The previous winner didn't confirm. You're the provisional winner for ${input.productName} at ${amount}. Confirm within ${windowLabel}: ${link}`;
  await sendTransactionalSms({ to: phone, body });
}

/** §8.2 — bid closed with no winner (producer). */
export async function notifyProducerBidNoWinner(input: {
  producerId: string;
  productName: string;
  batchId: string;
}): Promise<void> {
  const phone = await loadPersonPhone(input.producerId);
  if (!phone) return;

  const link = `${resolveAppBaseUrl()}/producer/batches/${input.batchId}`;
  const body = `Your bid for ${input.productName} ended with no winner. ${link}`;
  await sendTransactionalSms({ to: phone, body });
}
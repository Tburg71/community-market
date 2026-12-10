import { resolveAppBaseUrl } from "@/lib/sms/app-base-url";
import { loadTransactionalSmsTarget } from "@/lib/sms/person-phone";
import { sendTransactionalSms } from "@/lib/sms/send-transactional";

import { formatBidMoney } from "@/lib/bid/types";

function formatHours(hours: number): string {
  return hours === 1 ? "1h" : `${hours}h`;
}

/** §8.2 — bid closed provisional winner. */
export async function notifyProvisionalBidWinner(input: {
  memberId: string;
  bidId: string;
  productName: string;
  amountCents: number;
  confirmWindowHours: number;
}): Promise<void> {
  const target = await loadTransactionalSmsTarget(input.memberId);
  if (!target) return;

  const link = `${resolveAppBaseUrl()}/bid/${input.bidId}`;
  const amount = formatBidMoney(input.amountCents);
  const windowLabel = formatHours(input.confirmWindowHours);
  const body = `You won the bid for ${input.productName} at ${amount}! Confirm within ${windowLabel}: ${link}`;
  await sendTransactionalSms({
    to: target.phone,
    personId: target.personId,
    templateKey: "bid_closed_provisional_winner",
    body,
  });
}

/** §8.2 — previous winner lapsed; next bidder is provisional. */
export async function notifyNextProvisionalBidWinner(input: {
  memberId: string;
  bidId: string;
  productName: string;
  amountCents: number;
  confirmWindowHours: number;
}): Promise<void> {
  const target = await loadTransactionalSmsTarget(input.memberId);
  if (!target) return;

  const link = `${resolveAppBaseUrl()}/bid/${input.bidId}`;
  const amount = formatBidMoney(input.amountCents);
  const windowLabel = formatHours(input.confirmWindowHours);
  const body = `The previous winner didn't confirm. You're the provisional winner for ${input.productName} at ${amount}. Confirm within ${windowLabel}: ${link}`;
  await sendTransactionalSms({
    to: target.phone,
    personId: target.personId,
    templateKey: "bid_closed_next_provisional",
    body,
  });
}

/** §8.2 — bid closed with no winner (producer). */
export async function notifyProducerBidNoWinner(input: {
  producerId: string;
  productName: string;
  batchId: string;
}): Promise<void> {
  const target = await loadTransactionalSmsTarget(input.producerId);
  if (!target) return;

  const link = `${resolveAppBaseUrl()}/producer/batches/${input.batchId}`;
  const body = `Your bid for ${input.productName} ended with no winner. ${link}`;
  await sendTransactionalSms({
    to: target.phone,
    personId: target.personId,
    templateKey: "bid_closed_no_winner",
    body,
  });
}
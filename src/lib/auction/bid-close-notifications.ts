import { loadTransactionalSmsTarget } from "@/lib/sms/person-phone";
import { sendTransactionalSms } from "@/lib/sms/send-transactional";
import {
  renderBidClosedNextProvisionalBody,
  renderBidClosedNoWinnerBody,
  renderBidClosedProvisionalWinnerBody,
} from "@/lib/sms/templates";
import { SMS_TEMPLATE_KEYS } from "@/lib/sms/templates/keys";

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

  const body = renderBidClosedProvisionalWinnerBody({
    productName: input.productName,
    amountCents: input.amountCents,
    confirmWindowHours: input.confirmWindowHours,
    bidId: input.bidId,
  });
  await sendTransactionalSms({
    to: target.phone,
    personId: target.personId,
    templateKey: SMS_TEMPLATE_KEYS.bidClosedProvisionalWinner,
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

  const body = renderBidClosedNextProvisionalBody({
    productName: input.productName,
    amountCents: input.amountCents,
    confirmWindowHours: input.confirmWindowHours,
    bidId: input.bidId,
  });
  await sendTransactionalSms({
    to: target.phone,
    personId: target.personId,
    templateKey: SMS_TEMPLATE_KEYS.bidClosedNextProvisional,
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

  const body = renderBidClosedNoWinnerBody({
    productName: input.productName,
    batchId: input.batchId,
  });
  await sendTransactionalSms({
    to: target.phone,
    personId: target.personId,
    templateKey: SMS_TEMPLATE_KEYS.bidClosedNoWinner,
    body,
  });
}
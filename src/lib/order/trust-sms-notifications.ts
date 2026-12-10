import { prisma } from "@/lib/db";
import { loadTransactionalSmsTarget } from "@/lib/sms/person-phone";
import { sendTransactionalSms } from "@/lib/sms/send-transactional";
import {
  memberFirstName,
  renderOrderTrustRatingPromptBody,
} from "@/lib/sms/templates";
import { SMS_TEMPLATE_KEYS } from "@/lib/sms/templates/keys";

/** §8.2 trust rating prompt after order reaches `picked_up`. */
export async function dispatchOrderPickedUpTrustPrompts(input: {
  orderId: string;
}): Promise<void> {
  const order = await prisma.order.findUnique({
    where: { id: input.orderId },
    select: {
      id: true,
      memberId: true,
      producerId: true,
      member: { select: { displayName: true, phoneE164: true } },
      producer: { select: { displayName: true, phoneE164: true } },
    },
  });
  if (!order) return;

  const memberTarget = await loadTransactionalSmsTarget(order.memberId);
  if (memberTarget) {
    const body = renderOrderTrustRatingPromptBody({
      counterpartyFirstName: memberFirstName(order.producer.displayName),
      orderId: order.id,
      audience: "member",
    });
    await sendTransactionalSms({
      to: memberTarget.phone,
      personId: memberTarget.personId,
      templateKey: SMS_TEMPLATE_KEYS.orderTrustRatingPrompt,
      body,
    });
  }

  const producerTarget = await loadTransactionalSmsTarget(order.producerId);
  if (producerTarget) {
    const body = renderOrderTrustRatingPromptBody({
      counterpartyFirstName: memberFirstName(order.member.displayName),
      orderId: order.id,
      audience: "producer",
    });
    await sendTransactionalSms({
      to: producerTarget.phone,
      personId: producerTarget.personId,
      templateKey: SMS_TEMPLATE_KEYS.orderTrustRatingPrompt,
      body,
    });
  }
}
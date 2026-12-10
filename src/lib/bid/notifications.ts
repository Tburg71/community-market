import { prisma } from "@/lib/db";
import { loadTransactionalSmsTarget } from "@/lib/sms/person-phone";
import { sendTransactionalSms } from "@/lib/sms/send-transactional";
import { memberFirstName, renderBidHighBody } from "@/lib/sms/templates";
import { SMS_TEMPLATE_KEYS } from "@/lib/sms/templates/keys";

export async function dispatchBidHighNotification(input: {
  auctionId: string;
  batchId: string;
  amountCents: number;
  producerId: string;
  memberId: string;
}): Promise<void> {
  const target = await loadTransactionalSmsTarget(input.producerId);
  if (!target) return;

  const context = await prisma.auction.findUnique({
    where: { id: input.auctionId },
    select: {
      batch: {
        select: {
          product: { select: { name: true } },
        },
      },
    },
  });
  const member = await prisma.person.findUnique({
    where: { id: input.memberId },
    select: { displayName: true },
  });
  if (!context || !member) return;

  const body = renderBidHighBody({
    productName: context.batch.product.name,
    amountCents: input.amountCents,
    memberName: memberFirstName(member.displayName),
    batchId: input.batchId,
  });

  await sendTransactionalSms({
    to: target.phone,
    personId: target.personId,
    templateKey: SMS_TEMPLATE_KEYS.bidHigh,
    body,
  });
}
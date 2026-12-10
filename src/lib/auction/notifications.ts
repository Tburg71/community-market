import { prisma } from "@/lib/db";

import {
  notifyBidCancelledRecipients,
  notifyBidCancelledToMembers,
} from "./bid-cancel-sms";

export async function dispatchBidCancelledNotification(input: {
  auctionId: string;
  batchId: string;
  reason: string;
  bidsLost: number;
  recipients?: Array<{ memberId: string; bidId: string }>;
}): Promise<void> {
  if (input.bidsLost <= 0) return;

  const batch = await prisma.batch.findUnique({
    where: { id: input.batchId },
    select: { product: { select: { name: true } } },
  });
  const productName = batch?.product.name ?? "this product";

  if (input.recipients && input.recipients.length > 0) {
    await notifyBidCancelledRecipients({
      productName,
      recipients: input.recipients,
    });
    return;
  }

  await notifyBidCancelledToMembers({
    batchId: input.batchId,
    productName,
  });
}
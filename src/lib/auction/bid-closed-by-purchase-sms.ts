import { loadTransactionalSmsTarget } from "@/lib/sms/person-phone";
import { sendTransactionalSms } from "@/lib/sms/send-transactional";
import { renderBidClosedByPurchaseBody } from "@/lib/sms/templates";
import { SMS_TEMPLATE_KEYS } from "@/lib/sms/templates/keys";

export async function dispatchBidClosedByPurchaseNotification(input: {
  producerId: string;
  productName: string;
  batchId: string;
  purchaseKind: "Buy Now" | "Trade";
}): Promise<void> {
  const target = await loadTransactionalSmsTarget(input.producerId);
  if (!target) return;

  const body = renderBidClosedByPurchaseBody({
    productName: input.productName,
    purchaseKind: input.purchaseKind,
    batchId: input.batchId,
  });

  await sendTransactionalSms({
    to: target.phone,
    personId: target.personId,
    templateKey: SMS_TEMPLATE_KEYS.bidClosedByPurchase,
    body,
  });
}
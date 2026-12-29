import { loadTransactionalSmsTarget } from "@/lib/sms/person-phone";
import { sendTransactionalSms } from "@/lib/sms/send-transactional";
import { renderBidCancelledBody } from "@/lib/sms/templates";
import { SMS_TEMPLATE_KEYS } from "@/lib/sms/templates/keys";

export async function notifyBidCancelledRecipients(input: {
  productName: string;
  recipients: Array<{ memberId: string; bidId: string }>;
}): Promise<number> {
  const seen = new Set<string>();
  let notified = 0;

  for (const row of input.recipients) {
    if (seen.has(row.memberId)) continue;
    seen.add(row.memberId);

    const target = await loadTransactionalSmsTarget(row.memberId);
    if (!target) continue;

    const body = renderBidCancelledBody({
      productName: input.productName,
      bidId: row.bidId,
    });
    await sendTransactionalSms({
      to: target.phone,
      personId: target.personId,
      templateKey: SMS_TEMPLATE_KEYS.bidCancelled,
      body,
    });
    notified += 1;
  }

  return notified;
}

/** Notifies bidders when a batch-level auction cancel already collected recipients. */
export async function notifyBidCancelledToMembers(input: {
  batchId: string;
  productName: string;
  recipients?: Array<{ memberId: string; bidId: string }>;
}): Promise<number> {
  if (input.recipients && input.recipients.length > 0) {
    return notifyBidCancelledRecipients({
      productName: input.productName,
      recipients: input.recipients,
    });
  }
  return 0;
}
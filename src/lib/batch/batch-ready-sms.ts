import type { FulfillmentKind, PaymentPref } from "@prisma/client";

import { pickupWindowStart } from "@/lib/member/browse-catalog";
import { loadTransactionalSmsTarget } from "@/lib/sms/person-phone";
import { sendTransactionalSms } from "@/lib/sms/send-transactional";
import {
  formatFullPickupAddressFromSnapshot,
  formatPickupWindowLabel,
  formatSmsPaymentMethods,
  renderBatchReadyDeliveryBody,
  renderBatchReadyPickupBody,
  renderPickupReminderBody,
} from "@/lib/sms/templates";
import { SMS_TEMPLATE_KEYS } from "@/lib/sms/templates/keys";

function pickupEndTs(window: unknown): Date | null {
  if (
    typeof window === "object" &&
    window !== null &&
    "end_ts" in window &&
    typeof (window as { end_ts?: string }).end_ts === "string"
  ) {
    const d = new Date((window as { end_ts: string }).end_ts);
    return Number.isNaN(d.getTime()) ? null : d;
  }
  return null;
}

function pickupWindowFromSnapshot(snapshot: unknown): {
  start: Date | null;
  end: Date | null;
} {
  if (typeof snapshot !== "object" || snapshot === null) {
    return { start: null, end: null };
  }
  const window = (snapshot as { effectivePickupWindow?: unknown })
    .effectivePickupWindow;
  return {
    start: pickupWindowStart(window),
    end: pickupEndTs(window),
  };
}

export async function dispatchBatchReadyOrderSms(input: {
  orderId: string;
  memberId: string;
  producerName: string;
  fulfillmentMethod: FulfillmentKind;
  paymentPreference: PaymentPref;
  pickupLocationSnapshot: unknown;
}): Promise<boolean> {
  const target = await loadTransactionalSmsTarget(input.memberId);
  if (!target) return false;

  const payment = formatSmsPaymentMethods(input.paymentPreference);

  if (input.fulfillmentMethod === "delivery") {
    const body = renderBatchReadyDeliveryBody({
      producerName: input.producerName,
      paymentMethods: payment,
      orderId: input.orderId,
    });
    await sendTransactionalSms({
      to: target.phone,
      personId: target.personId,
      templateKey: SMS_TEMPLATE_KEYS.batchReadyDelivery,
      body,
    });
    return true;
  }

  const address =
    formatFullPickupAddressFromSnapshot(input.pickupLocationSnapshot) ??
    "see order details for pickup location";
  const body = renderBatchReadyPickupBody({
    producerName: input.producerName,
    fullPickupAddress: address,
    paymentMethods: payment,
    orderId: input.orderId,
  });
  await sendTransactionalSms({
    to: target.phone,
    personId: target.personId,
    templateKey: SMS_TEMPLATE_KEYS.batchReadyPickup,
    body,
  });
  return true;
}

/** Pickup reminder template body helper (T7.4 job calls dispatch). */
export async function dispatchPickupReminderOrderSms(input: {
  orderId: string;
  memberId: string;
  producerName: string;
  pickupLocationSnapshot: unknown;
}): Promise<boolean> {
  const target = await loadTransactionalSmsTarget(input.memberId);
  if (!target) return false;

  const window = pickupWindowFromSnapshot(input.pickupLocationSnapshot);
  const body = renderPickupReminderBody({
    producerName: input.producerName,
    pickupWindow: formatPickupWindowLabel(window),
    orderId: input.orderId,
  });

  await sendTransactionalSms({
    to: target.phone,
    personId: target.personId,
    templateKey: SMS_TEMPLATE_KEYS.pickupReminder,
    body,
  });
  return true;
}
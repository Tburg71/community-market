import type { PaymentPref, ProductGrouping } from "@prisma/client";

import { formatPickupAddressLine } from "@/lib/order/order-member-display";
import { formatBidMoney } from "@/lib/bid/types";
import { formatAvailabilityDate } from "@/lib/member/browse-catalog";
import { resolveAppBaseUrl } from "@/lib/sms/app-base-url";

import { renderSmsTemplate } from "@/lib/sms/templates/render-core";

export function groupingSmsLabel(grouping: ProductGrouping | string): string {
  const raw = String(grouping);
  return raw.charAt(0).toUpperCase() + raw.slice(1).toLowerCase();
}

export function memberFirstName(displayName: string): string {
  const trimmed = displayName.trim();
  if (!trimmed) return "A member";
  const first = trimmed.split(/\s+/)[0];
  return first ?? trimmed;
}

export function formatSmsPaymentMethods(preference: PaymentPref): string {
  switch (preference) {
    case "cash":
      return "cash";
    case "trade":
      return "trade";
    case "qr":
      return "QR";
    case "either":
      return "cash/trade";
    default:
      return "cash";
  }
}

export function formatPickupWindowLabel(input: {
  start: Date | null;
  end: Date | null;
}): string {
  if (!input.start) return "see order details";
  const datePart = formatAvailabilityDate(input.start);
  if (!input.end) return datePart;
  const timeFmt = new Intl.DateTimeFormat("en-US", {
    hour: "numeric",
    minute: "2-digit",
  });
  return `${datePart} ${timeFmt.format(input.start)}–${timeFmt.format(input.end)}`;
}

function formatItemCount(count: number): string {
  return count === 1 ? "1 item" : `${count} items`;
}

export function renderOrderCreatedBody(input: {
  memberFirstName: string;
  channelLabel: string;
  itemCount: number;
  fulfillment: "pickup" | "delivery";
  orderId: string;
}): string {
  return renderSmsTemplate(
    "New order from {{memberName}} ({{channel}}): {{items}}, {{fulfillment}}. {{link}}",
    {
      memberName: input.memberFirstName,
      channel: input.channelLabel,
      items: formatItemCount(input.itemCount),
      fulfillment: input.fulfillment,
      link: `${resolveAppBaseUrl()}/producer/orders/${input.orderId}`,
    },
  );
}

export function renderOrderUpdatedBody(input: {
  memberFirstName: string;
  changeSummary: string;
  orderId: string;
}): string {
  return renderSmsTemplate(
    "Order update from {{memberName}}: {{changes}}. {{link}}",
    {
      memberName: input.memberFirstName,
      changes: input.changeSummary,
      link: `${resolveAppBaseUrl()}/producer/orders/${input.orderId}`,
    },
  );
}

export function renderOrderCancelledMemberBody(input: {
  productName: string;
  producerName: string;
  cancelReason?: string;
  orderId: string;
}): string {
  const reason = input.cancelReason?.trim();
  const reasonSuffix = reason
    ? ` Reason: ${truncateNote(reason, 120)}.`
    : "";
  return renderSmsTemplate(
    "Your order for {{product}} from {{producer}} was cancelled.{{reasonSuffix}} {{link}}",
    {
      product: input.productName,
      producer: memberFirstName(input.producerName),
      reasonSuffix,
      link: `${resolveAppBaseUrl()}/order/${input.orderId}`,
    },
  );
}

export function renderOrderCancelledProducerBody(input: {
  memberFirstName: string;
  productName: string;
  orderId: string;
}): string {
  return renderSmsTemplate(
    "{{member}} cancelled their order for {{product}}. {{link}}",
    {
      member: input.memberFirstName,
      product: input.productName,
      link: `${resolveAppBaseUrl()}/producer/orders/${input.orderId}`,
    },
  );
}

export function renderTradeOfferBody(input: {
  memberName: string;
  skillsList: string;
  shortNote: string;
  orderId: string;
}): string {
  const notePart = input.shortNote.trim()
    ? `: '${truncateNote(input.shortNote.trim())}'`
    : "";
  return renderSmsTemplate(
    "New trade offer from {{member}} for {{skills}}{{note}}. {{link}}",
    {
      member: input.memberName,
      skills: input.skillsList,
      note: notePart,
      link: `${resolveAppBaseUrl()}/producer/orders/${input.orderId}`,
    },
  );
}

function truncateNote(note: string, max = 80): string {
  if (note.length <= max) return note;
  return `${note.slice(0, max - 1)}…`;
}

export function renderQueueJoinedBody(input: {
  position: number;
  productName: string;
  queueEntryId: string;
}): string {
  return renderSmsTemplate(
    "You're #{{position}} in line for {{product}}. We'll text you when it's ready. {{link}}",
    {
      position: input.position,
      product: input.productName,
      link: `${resolveAppBaseUrl()}/queue/${input.queueEntryId}`,
    },
  );
}

export function renderQueuePromotedBody(input: {
  productName: string;
  producerName: string;
  readyLabel: string;
  orderId: string;
}): string {
  return renderSmsTemplate(
    "Your queue entry was promoted to an order! {{product}} from {{producer}}, ready {{date}}. {{link}}",
    {
      product: input.productName,
      producer: input.producerName,
      date: input.readyLabel,
      link: `${resolveAppBaseUrl()}/order/${input.orderId}`,
    },
  );
}

export function renderBatchReadyPickupBody(input: {
  producerName: string;
  fullPickupAddress: string;
  paymentMethods: string;
  orderId: string;
}): string {
  return renderSmsTemplate(
    "Your order from {{producer}} is ready. Pick up at {{address}}. Pay by {{payment}}. {{link}}",
    {
      producer: input.producerName,
      address: input.fullPickupAddress,
      payment: input.paymentMethods,
      link: `${resolveAppBaseUrl()}/order/${input.orderId}`,
    },
  );
}

export function renderBatchReadyDeliveryBody(input: {
  producerName: string;
  paymentMethods: string;
  orderId: string;
}): string {
  return renderSmsTemplate(
    "Your order from {{producer}} is ready for delivery to your ZIP. {{producer}} will contact you to arrange. Pay by {{payment}} at handoff. {{link}}",
    {
      producer: input.producerName,
      payment: input.paymentMethods,
      link: `${resolveAppBaseUrl()}/order/${input.orderId}`,
    },
  );
}

export function renderPickupReminderBody(input: {
  producerName: string;
  pickupWindow: string;
  orderId: string;
}): string {
  return renderSmsTemplate(
    "Your order from {{producer}} is ready for pickup today at {{window}}. {{link}}",
    {
      producer: input.producerName,
      window: input.pickupWindow,
      link: `${resolveAppBaseUrl()}/order/${input.orderId}`,
    },
  );
}

export function renderBidHighBody(input: {
  productName: string;
  amountCents: number;
  memberName: string;
  batchId: string;
}): string {
  return renderSmsTemplate(
    "New bid on {{product}}: {{amount}} from {{member}}. {{link}}",
    {
      product: input.productName,
      amount: formatBidMoney(input.amountCents),
      member: input.memberName,
      link: `${resolveAppBaseUrl()}/producer/batches/${input.batchId}`,
    },
  );
}

function formatConfirmHours(hours: number): string {
  return hours === 1 ? "1h" : `${hours}h`;
}

export function renderBidClosedProvisionalWinnerBody(input: {
  productName: string;
  amountCents: number;
  confirmWindowHours: number;
  bidId: string;
}): string {
  return renderSmsTemplate(
    "You won the bid for {{product}} at {{amount}}! Confirm within {{hours}}: {{link}}",
    {
      product: input.productName,
      amount: formatBidMoney(input.amountCents),
      hours: formatConfirmHours(input.confirmWindowHours),
      link: `${resolveAppBaseUrl()}/bid/${input.bidId}`,
    },
  );
}

export function renderBidClosedNextProvisionalBody(input: {
  productName: string;
  amountCents: number;
  confirmWindowHours: number;
  bidId: string;
}): string {
  return renderSmsTemplate(
    "The previous winner didn't confirm. You're the provisional winner for {{product}} at {{amount}}. Confirm within {{hours}}: {{link}}",
    {
      product: input.productName,
      amount: formatBidMoney(input.amountCents),
      hours: formatConfirmHours(input.confirmWindowHours),
      link: `${resolveAppBaseUrl()}/bid/${input.bidId}`,
    },
  );
}

export function renderBidClosedNoWinnerBody(input: {
  productName: string;
  batchId: string;
}): string {
  return renderSmsTemplate(
    "Your bid for {{product}} ended with no winner. {{link}}",
    {
      product: input.productName,
      link: `${resolveAppBaseUrl()}/producer/batches/${input.batchId}`,
    },
  );
}

export function renderBidClosedByPurchaseBody(input: {
  productName: string;
  purchaseKind: "Buy Now" | "Trade";
  batchId: string;
}): string {
  return renderSmsTemplate(
    "Your bid for {{product}} was closed by a {{kind}} purchase. {{link}}",
    {
      product: input.productName,
      kind: input.purchaseKind,
      link: `${resolveAppBaseUrl()}/producer/batches/${input.batchId}`,
    },
  );
}

export function renderBidCancelledBody(input: {
  productName: string;
  bidId: string;
}): string {
  return renderSmsTemplate("The bid for {{product}} was cancelled. {{link}}", {
    product: input.productName,
    link: `${resolveAppBaseUrl()}/bid/${input.bidId}`,
  });
}

export function renderKeywordNewProductBody(input: {
  grouping: ProductGrouping | string;
  productName: string;
  producerName: string;
  city: string;
  postalCode: string;
  productId: string;
}): string {
  return renderSmsTemplate(
    "New in {{grouping}}: {{product}} from {{producer}} ({{cityZip}}). {{link}}",
    {
      grouping: groupingSmsLabel(input.grouping),
      product: input.productName,
      producer: input.producerName,
      cityZip: `${input.city}, ${input.postalCode}`,
      link: `${resolveAppBaseUrl()}/p/${input.productId}`,
    },
  );
}

export function renderKeywordNewBatchBody(input: {
  grouping: ProductGrouping | string;
  productName: string;
  producerName: string;
  readyDate: Date | null;
  productId: string;
}): string {
  const dateLabel = input.readyDate
    ? formatAvailabilityDate(input.readyDate)
    : "soon";
  return renderSmsTemplate(
    "New batch in {{grouping}}: {{product}} from {{producer}}. Ready {{date}}. {{link}}",
    {
      grouping: groupingSmsLabel(input.grouping),
      product: input.productName,
      producer: input.producerName,
      date: dateLabel,
      link: `${resolveAppBaseUrl()}/p/${input.productId}`,
    },
  );
}

export function renderKeywordNewSkillWantedBody(input: {
  skill: string;
  producerName: string;
  skillWantedId: string;
}): string {
  return renderSmsTemplate(
    "New skill wanted: {{skill}} from {{producer}}. {{link}}",
    {
      skill: input.skill,
      producer: input.producerName,
      link: `${resolveAppBaseUrl()}/skills/${input.skillWantedId}`,
    },
  );
}

export function renderProductSubscriptionBatchBody(input: {
  productName: string;
  producerName: string;
  readyDate: Date | null;
  productId: string;
}): string {
  const dateLabel = input.readyDate
    ? formatAvailabilityDate(input.readyDate)
    : "soon";
  return renderSmsTemplate(
    "New batch of {{product}} from {{producer}}. Ready {{date}}. {{link}}",
    {
      product: input.productName,
      producer: input.producerName,
      date: dateLabel,
      link: `${resolveAppBaseUrl()}/p/${input.productId}`,
    },
  );
}

export function renderPlanExpiringSoonBody(input: {
  expiryDate: Date;
  link?: string;
}): string {
  const dateLabel = new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  }).format(input.expiryDate);
  return renderSmsTemplate(
    "Your paid plan expires on {{date}}. Contact admin to renew. {{link}}",
    {
      date: dateLabel,
      link: input.link ?? `${resolveAppBaseUrl()}/producer/settings/plan`,
    },
  );
}

export function renderPlanExpiredBody(input: { link?: string }): string {
  return renderSmsTemplate(
    "Your paid plan has expired. Existing media preserved, but you can't add new media beyond free-plan limits until renewed. {{link}}",
    {
      link: input.link ?? `${resolveAppBaseUrl()}/producer/settings/plan`,
    },
  );
}

export function renderPlanUpdatedBody(input: {
  summary: string;
  link?: string;
}): string {
  return renderSmsTemplate("{{summary}} {{link}}", {
    summary: input.summary.trim(),
    link: input.link ?? `${resolveAppBaseUrl()}/producer/settings/plan`,
  });
}

export function renderProducerCapLifoPauseBody(input: {
  pausedCount: number;
  freeActiveLimit: number;
  link?: string;
}): string {
  const listings =
    input.pausedCount === 1 ? "1 listing was" : `${input.pausedCount} listings were`;
  return renderSmsTemplate(
    "{{listings}} paused to match the free plan limit of {{freeLimit}} active listings. Review My plan: {{link}}",
    {
      listings,
      freeLimit: String(input.freeActiveLimit),
      link: input.link ?? `${resolveAppBaseUrl()}/producer/settings/plan`,
    },
  );
}

export function renderBatchCancelledBody(input: {
  productName: string;
  batchDate: Date | null;
  detailLink: string;
}): string {
  const dateLabel = input.batchDate
    ? formatAvailabilityDate(input.batchDate)
    : "this batch";
  return renderSmsTemplate(
    "The batch for {{product}} on {{date}} was cancelled. {{link}}",
    {
      product: input.productName,
      date: dateLabel,
      link: input.detailLink,
    },
  );
}

export function renderProducerApplicationApprovedBody(input: {
  link?: string;
}): string {
  return renderSmsTemplate(
    "Welcome! Your producer application was approved. {{link}}",
    { link: input.link ?? `${resolveAppBaseUrl()}/producer` },
  );
}

export function renderProducerApplicationDeniedBody(input: {
  reason: string;
}): string {
  return renderSmsTemplate(
    "Your producer application was not approved. Reason: {{reason}}. Contact the founder to appeal.",
    { reason: input.reason.trim() || "not specified" },
  );
}

export function renderOrderTrustRatingPromptBody(input: {
  counterpartyFirstName: string;
  orderId: string;
  audience: "member" | "producer";
}): string {
  const link =
    input.audience === "producer"
      ? `${resolveAppBaseUrl()}/producer/orders/${input.orderId}`
      : `${resolveAppBaseUrl()}/order/${input.orderId}`;
  return renderSmsTemplate(
    "How was your order with {{name}}? Rate your experience (private): {{link}}",
    { name: input.counterpartyFirstName, link },
  );
}

export function formatFullPickupAddressFromSnapshot(
  snapshot: unknown,
): string | null {
  if (typeof snapshot !== "object" || snapshot === null) return null;
  const row = snapshot as Record<string, unknown>;
  const street = String(row.streetAddress ?? "").trim();
  const city = String(row.city ?? "").trim();
  const state = String(row.state ?? "").trim();
  const postalCode = String(row.postalCode ?? "").trim();
  if (!street || !city || !state || !postalCode) return null;
  return formatPickupAddressLine({
    streetAddress: street,
    city,
    state,
    postalCode,
  });
}
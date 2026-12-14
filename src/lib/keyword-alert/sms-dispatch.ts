import type { ProductGrouping } from "@prisma/client";

import { pickupWindowStart } from "@/lib/member/browse-catalog";
import { resolveAppBaseUrl } from "@/lib/sms/app-base-url";
import { loadMarketingSmsTarget } from "@/lib/sms/person-phone";
import { sendMarketingSms } from "@/lib/sms/send-marketing";
import {
  renderKeywordNewBatchBody,
  renderKeywordNewSkillWantedBody,
  renderProductSubscriptionBatchBody,
} from "@/lib/sms/templates";
import { SMS_TEMPLATE_KEYS } from "@/lib/sms/templates/keys";

export async function dispatchKeywordBatchOpenAlerts(input: {
  productId: string;
  productName: string;
  grouping: ProductGrouping;
  producerDisplayName: string;
  effectivePickupWindow: unknown;
  recipients: Array<{ memberId: string; alertId: string }>;
}): Promise<number> {
  if (input.recipients.length === 0) return 0;

  const readyDate = pickupWindowStart(input.effectivePickupWindow);
  const body = renderKeywordNewBatchBody({
    grouping: input.grouping,
    productName: input.productName,
    producerName: input.producerDisplayName,
    readyDate,
    productId: input.productId,
  });
  const digestSummary = `Batch: ${input.productName}`;

  let sent = 0;
  for (const row of input.recipients) {
    const target = await loadMarketingSmsTarget(row.memberId);
    if (!target) continue;
    await sendMarketingSms({
      personId: target.personId,
      to: target.phone,
      body,
      marketingKind: "keyword_alert",
      templateKey: SMS_TEMPLATE_KEYS.keywordNewBatch,
      digestSummary,
      digestDeepLink: `${resolveAppBaseUrl()}/settings/keywords`,
    });
    sent += 1;
  }
  return sent;
}

export async function dispatchProductSubscriptionBatchAlerts(input: {
  productId: string;
  productName: string;
  producerDisplayName: string;
  effectivePickupWindow: unknown;
  memberIds: string[];
}): Promise<number> {
  if (input.memberIds.length === 0) return 0;

  const readyDate = pickupWindowStart(input.effectivePickupWindow);
  const body = renderProductSubscriptionBatchBody({
    productName: input.productName,
    producerName: input.producerDisplayName,
    readyDate,
    productId: input.productId,
  });
  const digestSummary = `Subscription: ${input.productName}`;

  let sent = 0;
  for (const memberId of input.memberIds) {
    const target = await loadMarketingSmsTarget(memberId);
    if (!target) continue;
    await sendMarketingSms({
      personId: target.personId,
      to: target.phone,
      body,
      marketingKind: "product_subscription",
      templateKey: SMS_TEMPLATE_KEYS.productSubscriptionBatch,
      digestSummary,
      digestDeepLink: `${resolveAppBaseUrl()}/p/${input.productId}`,
    });
    sent += 1;
  }
  return sent;
}

export async function dispatchKeywordSkillWantedAlerts(input: {
  skillWantedId: string;
  skill: string;
  producerDisplayName: string;
  memberIds: string[];
}): Promise<number> {
  if (input.memberIds.length === 0) return 0;

  const body = renderKeywordNewSkillWantedBody({
    skill: input.skill,
    producerName: input.producerDisplayName,
    skillWantedId: input.skillWantedId,
  });
  const digestSummary = `Skill: ${input.skill}`;

  let sent = 0;
  for (const memberId of input.memberIds) {
    const target = await loadMarketingSmsTarget(memberId);
    if (!target) continue;
    await sendMarketingSms({
      personId: target.personId,
      to: target.phone,
      body,
      marketingKind: "keyword_alert",
      templateKey: SMS_TEMPLATE_KEYS.keywordNewSkillWanted,
      digestSummary,
      digestDeepLink: `${resolveAppBaseUrl()}/settings/keywords`,
    });
    sent += 1;
  }
  return sent;
}
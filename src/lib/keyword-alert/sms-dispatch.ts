import type { ProductGrouping } from "@prisma/client";

import { prisma } from "@/lib/db";
import { keywordMatchesText } from "@/lib/keyword-alert/match";
import { pickupWindowStart } from "@/lib/member/browse-catalog";
import { resolveAppBaseUrl } from "@/lib/sms/app-base-url";
import { loadMarketingSmsTarget } from "@/lib/sms/person-phone";
import { sendMarketingSms } from "@/lib/sms/send-marketing";
import {
  renderKeywordNewBatchBody,
  renderKeywordNewProductBody,
  renderKeywordNewSkillWantedBody,
  renderProductSubscriptionBatchBody,
} from "@/lib/sms/templates";
import { SMS_TEMPLATE_KEYS } from "@/lib/sms/templates/keys";

export async function dispatchKeywordProductCreatedAlerts(input: {
  productId: string;
  productName: string;
  grouping: ProductGrouping;
  producerId: string;
  producerDisplayName: string;
  producerCity: string;
  producerPostalCode: string;
}): Promise<number> {
  const alerts = await prisma.keywordAlert.findMany({
    where: { status: "active" },
    select: { id: true, keyword: true, memberId: true },
  });
  const matching = alerts.filter((row) =>
    keywordMatchesText(row.keyword, input.productName),
  );
  if (matching.length === 0) return 0;

  const now = new Date();
  await prisma.keywordAlert.updateMany({
    where: { id: { in: matching.map((row) => row.id) } },
    data: { lastNotifiedAt: now },
  });

  const body = renderKeywordNewProductBody({
    grouping: input.grouping,
    productName: input.productName,
    producerName: input.producerDisplayName,
    city: input.producerCity,
    postalCode: input.producerPostalCode,
    productId: input.productId,
  });
  const digestSummary = `${input.productName} (${groupingLabel(input.grouping)})`;

  let sent = 0;
  for (const row of matching) {
    const target = await loadMarketingSmsTarget(row.memberId);
    if (!target) continue;
    await sendMarketingSms({
      personId: target.personId,
      to: target.phone,
      body,
      marketingKind: "keyword_alert",
      templateKey: SMS_TEMPLATE_KEYS.keywordNewProduct,
      digestSummary,
      digestDeepLink: `${resolveAppBaseUrl()}/settings/keywords`,
    });
    sent += 1;
  }
  return sent;
}

function groupingLabel(grouping: ProductGrouping): string {
  return grouping === "livestock" ? "Livestock" : "Food";
}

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
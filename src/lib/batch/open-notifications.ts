import { prisma } from "@/lib/db";
import {
  dispatchKeywordBatchOpenAlerts,
  dispatchProductSubscriptionBatchAlerts,
} from "@/lib/keyword-alert/sms-dispatch";
import { keywordMatchesText } from "@/lib/keyword-alert/match";

export type BatchOpenNotificationResult = {
  keywordAlertsDispatched: number;
  productSubscriptionsDispatched: number;
};

/**
 * Sends keyword-alert and product-subscription SMS when a batch opens (§8.2).
 */
export async function dispatchBatchOpenNotifications(
  batchId: string,
  productId: string,
  productName: string,
): Promise<BatchOpenNotificationResult> {
  const batch = await prisma.batch.findUnique({
    where: { id: batchId },
    select: {
      effectivePickupWindow: true,
      product: {
        select: {
          id: true,
          name: true,
          grouping: true,
          producer: { select: { displayName: true } },
        },
      },
    },
  });
  if (!batch) {
    return { keywordAlertsDispatched: 0, productSubscriptionsDispatched: 0 };
  }

  const [keywordAlerts, subscriptions] = await Promise.all([
    prisma.keywordAlert.findMany({
      where: { status: "active" },
      select: { id: true, keyword: true, memberId: true },
    }),
    prisma.productSubscription.findMany({
      where: { productId, status: "active" },
      select: { id: true, memberId: true },
    }),
  ]);

  const matchingAlerts = keywordAlerts.filter((row) =>
    keywordMatchesText(row.keyword, productName),
  );

  const now = new Date();

  if (matchingAlerts.length > 0) {
    await prisma.keywordAlert.updateMany({
      where: { id: { in: matchingAlerts.map((row) => row.id) } },
      data: { lastNotifiedAt: now },
    });
  }

  if (subscriptions.length > 0) {
    await prisma.productSubscription.updateMany({
      where: { id: { in: subscriptions.map((row) => row.id) } },
      data: { lastNotifiedAt: now },
    });
  }

  const producerName = batch.product.producer.displayName;

  const keywordAlertsDispatched = await dispatchKeywordBatchOpenAlerts({
    productId,
    productName: batch.product.name,
    grouping: batch.product.grouping,
    producerDisplayName: producerName,
    effectivePickupWindow: batch.effectivePickupWindow,
    recipients: matchingAlerts.map((row) => ({
      memberId: row.memberId,
      alertId: row.id,
    })),
  });

  const productSubscriptionsDispatched =
    await dispatchProductSubscriptionBatchAlerts({
      productId,
      productName: batch.product.name,
      producerDisplayName: producerName,
      effectivePickupWindow: batch.effectivePickupWindow,
      memberIds: subscriptions.map((row) => row.memberId),
    });

  return {
    keywordAlertsDispatched,
    productSubscriptionsDispatched,
  };
}

export type BatchReadyNotificationResult = {
  ordersNotified: number;
};

/** Transactional member notifications when a batch is marked ready (§8.2). */
export async function dispatchBatchReadyNotifications(
  batchId: string,
): Promise<BatchReadyNotificationResult> {
  const orders = await prisma.order.findMany({
    where: { batchId, status: { in: ["ordered", "ready"] } },
    select: {
      id: true,
      memberId: true,
      fulfillmentMethod: true,
      paymentPreference: true,
      pickupLocationSnapshot: true,
      producer: { select: { displayName: true } },
    },
  });

  if (orders.length === 0) {
    return { ordersNotified: 0 };
  }

  const { dispatchBatchReadyOrderSms } =
    await import("@/lib/batch/batch-ready-sms");

  let ordersNotified = 0;
  for (const order of orders) {
    const sent = await dispatchBatchReadyOrderSms({
      orderId: order.id,
      memberId: order.memberId,
      producerName: order.producer.displayName,
      fulfillmentMethod: order.fulfillmentMethod,
      paymentPreference: order.paymentPreference,
      pickupLocationSnapshot: order.pickupLocationSnapshot,
    });
    if (sent) ordersNotified += 1;
  }

  return { ordersNotified };
}
import { prisma } from "@/lib/db";

export type BatchOpenNotificationResult = {
  keywordAlertsDispatched: number;
  productSubscriptionsDispatched: number;
};

function keywordMatchesProductName(keyword: string, productName: string): boolean {
  return productName.toLowerCase().includes(keyword.trim().toLowerCase());
}

/**
 * Queues keyword-alert and product-subscription recipients when a batch opens.
 * SMS delivery is deferred to the notifications phase; this records intent and
 * updates `last_notified_ts` for idempotent replays at the data layer.
 */
export async function dispatchBatchOpenNotifications(
  batchId: string,
  productId: string,
  productName: string,
): Promise<BatchOpenNotificationResult> {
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
    keywordMatchesProductName(row.keyword, productName),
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

  if (matchingAlerts.length > 0 || subscriptions.length > 0) {
    console.info("batch open notifications (SMS deferred)", {
      batchId,
      productId,
      keywordAlerts: matchingAlerts.length,
      productSubscriptions: subscriptions.length,
    });
  }

  return {
    keywordAlertsDispatched: matchingAlerts.length,
    productSubscriptionsDispatched: subscriptions.length,
  };
}

export type BatchReadyNotificationResult = {
  ordersNotified: number;
};

/** Transactional member notifications when a batch is marked ready (SMS deferred). */
export async function dispatchBatchReadyNotifications(
  batchId: string,
): Promise<BatchReadyNotificationResult> {
  const orders = await prisma.order.findMany({
    where: { batchId, status: { in: ["ordered", "ready"] } },
    select: { id: true, memberId: true },
  });

  if (orders.length > 0) {
    console.info("batch ready notifications (SMS deferred)", {
      batchId,
      orderCount: orders.length,
    });
  }

  return { ordersNotified: orders.length };
}
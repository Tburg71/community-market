import type { PaymentPref, Prisma } from "@prisma/client";

import { resolveEffectiveBatchAvailableQuantity } from "@/lib/batch/capacity-pool";
import { isMtoOfferingBatch } from "@/lib/batch/mto-slice";
import { BatchStockError, reserveBatchStock } from "@/lib/batch/stock-reservation";
import { resolveEffectiveProductDelivery } from "@/lib/delivery-config/inheritance";
import { serializeDeliveryConfig } from "@/lib/delivery-config/serialize";
import { prisma } from "@/lib/db";
import { evaluateDeliveryEligibilityWithFee } from "@/lib/member/delivery-eligibility";
import { readBuyNowPriceCents } from "@/lib/member/browse-catalog";

import { dispatchBidClosedByPurchaseNotification } from "@/lib/auction/bid-closed-by-purchase-sms";
import { cancelOpenAuctionsOnBatch } from "@/lib/batch/cancel-cascade";

import { batchHasActiveBids } from "./active-bids";
import { OrderServiceError } from "./order-errors";
import type { CreateProductOrderBody } from "./order-validation";
import { dispatchOrderCreatedNotification } from "./order-notifications";
import {
  lockAndValidateMtoOfferingInTx,
  materializeMtoSliceAndReserve,
  requireMtoPickupLocalDate,
  resolveOfferingBatchId,
  type MtoOfferingWithRelations,
} from "./mto-order-commit";
import { buildPickupLocationSnapshot } from "./pickup-snapshot";
import { serializeOrderSummary } from "./serialize";
import {
  ORDER_ACTIVE_BID_MESSAGE,
  ORDER_DELIVERY_ITEMS_MESSAGE,
  ORDER_DELIVERY_ZIP_MESSAGE,
  ORDER_DUPLICATE_BATCH_MESSAGE,
  ORDER_TRADE_NOTE_MESSAGE,
} from "./types";

function assertBuyNowPaymentAllowed(
  paymentPreference: PaymentPref,
  acceptTrade: boolean,
  memberNote: string | null | undefined,
): void {
  if (paymentPreference === "trade" && !acceptTrade) {
    throw new OrderServiceError(
      "Trade is not available for this product.",
      422,
    );
  }
  if (paymentPreference === "trade" && !memberNote?.trim()) {
    throw new OrderServiceError(ORDER_TRADE_NOTE_MESSAGE, 422, {
      memberNote: ORDER_TRADE_NOTE_MESSAGE,
    });
  }
}

export async function createMemberProductOrder(
  memberId: string,
  body: CreateProductOrderBody,
) {
  const now = new Date();
  const isTradeChannel = body.saleChannel === "trade";

  const member = await prisma.person.findUnique({
    where: { id: memberId },
    select: { id: true, postalCode: true },
  });
  if (!member) {
    throw new OrderServiceError("Member not found", 404);
  }

  const offeringBatchId = resolveOfferingBatchId(body);
  const batch = await prisma.batch.findUnique({
    where: { id: offeringBatchId },
    include: {
      product: {
        include: {
          channels: true,
          producer: {
            include: { producerDeliveryConfig: true },
          },
        },
      },
      pickupLocation: true,
    },
  });

  if (!batch) {
    throw new OrderServiceError("Batch not found", 404);
  }

  if (batch.productId !== body.productId) {
    throw new OrderServiceError("Product does not match this batch.", 400);
  }

  if (isMtoOfferingBatch(batch)) {
    return createMemberMtoOfferingOrder(
      memberId,
      member,
      body,
      batch as MtoOfferingWithRelations,
      isTradeChannel,
    );
  }

  const { loadCase3PoolForAnchorBatchId, isCase3AnchorBatchRow } = await import(
    "./case3-order-commit"
  );
  if (isCase3AnchorBatchRow(batch)) {
    const case3 = await loadCase3PoolForAnchorBatchId(batch.id);
    if (case3) {
      return createMemberCase3ReadyNowOrder(
        memberId,
        member,
        body,
        case3.anchor,
        isTradeChannel,
      );
    }
  }

  const product = batch.product;
  const producer = product.producer;
  if (!producer) {
    throw new OrderServiceError("Producer not found", 404);
  }

  const acceptTrade =
    product.channels.find((c) => c.channel === "trade")?.enabled ?? false;

  const buyNowPriceCents = readBuyNowPriceCents(product.channels);

  let unitPriceCents: number;
  if (isTradeChannel) {
    if (!acceptTrade) {
      throw new OrderServiceError("Trade is not enabled for this product.", 409);
    }
    unitPriceCents = 0;
  } else {
    if (buyNowPriceCents === null) {
      throw new OrderServiceError("Buy now is not enabled for this product.", 409);
    }
    unitPriceCents = buyNowPriceCents;
    assertBuyNowPaymentAllowed(
      body.paymentPreference,
      acceptTrade,
      body.memberNote,
    );
  }

  const deliveryConfig = serializeDeliveryConfig(
    producer.producerDeliveryConfig,
  );
  const effective = resolveEffectiveProductDelivery(product, deliveryConfig);

  if (body.fulfillmentMethod === "delivery") {
    if (!effective.deliveryAvailable) {
      throw new OrderServiceError(ORDER_DELIVERY_ITEMS_MESSAGE, 422);
    }
    const eligibility = evaluateDeliveryEligibilityWithFee(
      effective,
      member.postalCode,
    );
    if (eligibility.kind !== "eligible") {
      throw new OrderServiceError(ORDER_DELIVERY_ZIP_MESSAGE, 422);
    }
  }

  const deliveryFeeCents =
    body.fulfillmentMethod === "delivery"
      ? (effective.deliveryFeeCents ?? 0)
      : null;

  const existingOrder = await prisma.order.findFirst({
    where: {
      memberId,
      batchId: batch.id,
      status: { in: ["ordered", "ready"] },
    },
    select: { id: true },
  });
  if (existingOrder) {
    throw new OrderServiceError(ORDER_DUPLICATE_BATCH_MESSAGE, 409);
  }

  if (batch.mode === "batch") {
    const available = await resolveEffectiveBatchAvailableQuantity(
      batch.creationEventId,
      batch.availableQuantity,
    );
    if (available != null && body.quantity > available) {
      throw new OrderServiceError(`Only ${available} available.`, 409);
    }
  }

  const snapshot = buildPickupLocationSnapshot(
    batch.pickupLocation,
    batch,
  );

  let created: {
    orderId: string;
    summary: ReturnType<typeof serializeOrderSummary>;
    auctionsClosedByPurchase: number;
  };

  try {
    created = await prisma.$transaction(async (tx) => {
      if (await batchHasActiveBids(tx, batch.id)) {
        throw new OrderServiceError(ORDER_ACTIVE_BID_MESSAGE, 409);
      }

      let auctionsClosedByPurchase = 0;
      if (isTradeChannel || body.saleChannel === "buy_now") {
        const auctionCancel = await cancelOpenAuctionsOnBatch(tx, batch.id, now);
        auctionsClosedByPurchase = auctionCancel.auctionsCancelled;
      }

      await reserveBatchStock(tx, {
        batchId: batch.id,
        quantity: body.quantity,
        now,
      });

      const order = await tx.order.create({
        data: {
          memberId,
          producerId: producer.id,
          batchId: batch.id,
          paymentPreference: body.paymentPreference,
          memberNote: body.memberNote?.trim() || null,
          saleChannel: body.saleChannel,
          fulfillmentMethod: body.fulfillmentMethod,
          pickupLocationSnapshot: snapshot as Prisma.InputJsonValue,
          deliveryFeeCents: deliveryFeeCents ?? null,
        },
      });

      const item = await tx.orderItem.create({
        data: {
          orderId: order.id,
          productId: product.id,
          quantity: body.quantity,
          unitPriceCents,
        },
      });

      return {
        orderId: order.id,
        summary: serializeOrderSummary(order, [item]),
        auctionsClosedByPurchase,
      };
    });
  } catch (error) {
    if (error instanceof OrderServiceError) throw error;
    if (error instanceof BatchStockError) {
      throw new OrderServiceError(error.message, error.status);
    }
    throw error;
  }

  void dispatchOrderCreatedNotification({
    orderId: created.orderId,
    producerId: producer.id,
    memberId,
    batchId: batch.id,
  }).catch((error) => {
    console.error("order created notification failed", error);
  });

  if (created.auctionsClosedByPurchase > 0) {
    const purchaseKind = isTradeChannel ? "Trade" : "Buy Now";
    void dispatchBidClosedByPurchaseNotification({
      producerId: producer.id,
      productName: product.name,
      batchId: batch.id,
      purchaseKind,
    }).catch((error) => {
      console.error("bid closed by purchase notification failed", error);
    });
  }

  return {
    orderId: created.orderId,
    summary: created.summary,
  };
}

async function createMemberMtoOfferingOrder(
  memberId: string,
  member: { id: string; postalCode: string | null },
  body: CreateProductOrderBody,
  offering: MtoOfferingWithRelations,
  isTradeChannel: boolean,
) {
  const now = new Date();
  const pickupLocalDate = requireMtoPickupLocalDate(body.pickupLocalDate);

  const product = offering.product;
  const producer = product.producer;
  if (!producer) {
    throw new OrderServiceError("Producer not found", 404);
  }

  const acceptTrade =
    product.channels.find((c) => c.channel === "trade")?.enabled ?? false;
  const buyNowPriceCents = readBuyNowPriceCents(product.channels);

  let unitPriceCents: number;
  if (isTradeChannel) {
    if (!acceptTrade) {
      throw new OrderServiceError("Trade is not enabled for this product.", 409);
    }
    unitPriceCents = 0;
  } else {
    if (buyNowPriceCents === null) {
      throw new OrderServiceError("Buy now is not enabled for this product.", 409);
    }
    unitPriceCents = buyNowPriceCents;
    assertBuyNowPaymentAllowed(
      body.paymentPreference,
      acceptTrade,
      body.memberNote,
    );
  }

  const deliveryConfig = serializeDeliveryConfig(
    producer.producerDeliveryConfig,
  );
  const effective = resolveEffectiveProductDelivery(product, deliveryConfig);

  if (body.fulfillmentMethod === "delivery") {
    if (!effective.deliveryAvailable) {
      throw new OrderServiceError(ORDER_DELIVERY_ITEMS_MESSAGE, 422);
    }
    const eligibility = evaluateDeliveryEligibilityWithFee(
      effective,
      member.postalCode,
    );
    if (eligibility.kind !== "eligible") {
      throw new OrderServiceError(ORDER_DELIVERY_ZIP_MESSAGE, 422);
    }
  }

  const deliveryFeeCents =
    body.fulfillmentMethod === "delivery"
      ? (effective.deliveryFeeCents ?? 0)
      : null;

  let created: {
    orderId: string;
    summary: ReturnType<typeof serializeOrderSummary>;
    auctionsClosedByPurchase: number;
    sliceBatchId: string;
  };

  try {
    created = await prisma.$transaction(async (tx) => {
      const lockedOffering = await lockAndValidateMtoOfferingInTx(
        tx,
        offering.id,
        pickupLocalDate,
        body.quantity,
        now,
      );

      const sliceBatchId = await materializeMtoSliceAndReserve(
        tx,
        lockedOffering,
        pickupLocalDate,
        body.quantity,
        now,
      );

      const sliceBatch = await tx.batch.findUnique({
        where: { id: sliceBatchId },
        include: { pickupLocation: true },
      });
      if (!sliceBatch) {
        throw new OrderServiceError("Could not materialize pickup batch.", 500);
      }

      const existingActiveOrder = await tx.order.findFirst({
        where: {
          memberId,
          batchId: sliceBatchId,
          status: { in: ["ordered", "ready"] },
        },
        select: { id: true },
      });
      if (existingActiveOrder) {
        throw new OrderServiceError(ORDER_DUPLICATE_BATCH_MESSAGE, 409);
      }

      let auctionsClosedByPurchase = 0;
      if (isTradeChannel || body.saleChannel === "buy_now") {
        const auctionCancel = await cancelOpenAuctionsOnBatch(tx, sliceBatchId, now);
        auctionsClosedByPurchase = auctionCancel.auctionsCancelled;
      }

      const snapshot = buildPickupLocationSnapshot(
        sliceBatch.pickupLocation,
        sliceBatch,
      );

      const cancelledOrder = await tx.order.findFirst({
        where: {
          memberId,
          producerId: producer.id,
          batchId: sliceBatchId,
          status: "cancelled",
        },
        select: {
          id: true,
          items: { select: { id: true } },
        },
      });

      let order: Awaited<ReturnType<typeof tx.order.create>>;
      let item: Awaited<ReturnType<typeof tx.orderItem.create>>;

      if (cancelledOrder) {
        const lineItemId = cancelledOrder.items[0]?.id;
        if (!lineItemId) {
          throw new OrderServiceError("Could not restore cancelled order.", 500);
        }

        order = await tx.order.update({
          where: { id: cancelledOrder.id },
          data: {
            status: "ordered",
            paymentPreference: body.paymentPreference,
            memberNote: body.memberNote?.trim() || null,
            saleChannel: body.saleChannel,
            fulfillmentMethod: body.fulfillmentMethod,
            pickupLocationSnapshot: snapshot as Prisma.InputJsonValue,
            deliveryFeeCents: deliveryFeeCents ?? null,
            readyAt: null,
            pickedUpAt: null,
            pickedUpSource: null,
            settledAmountCents: null,
            requestedAt: now,
          },
        });

        item = await tx.orderItem.update({
          where: { id: lineItemId },
          data: {
            quantity: body.quantity,
            unitPriceCents,
          },
        });
      } else {
        order = await tx.order.create({
          data: {
            memberId,
            producerId: producer.id,
            batchId: sliceBatchId,
            paymentPreference: body.paymentPreference,
            memberNote: body.memberNote?.trim() || null,
            saleChannel: body.saleChannel,
            fulfillmentMethod: body.fulfillmentMethod,
            pickupLocationSnapshot: snapshot as Prisma.InputJsonValue,
            deliveryFeeCents: deliveryFeeCents ?? null,
          },
        });

        item = await tx.orderItem.create({
          data: {
            orderId: order.id,
            productId: product.id,
            quantity: body.quantity,
            unitPriceCents,
          },
        });
      }

      return {
        orderId: order.id,
        summary: serializeOrderSummary(order, [item]),
        auctionsClosedByPurchase,
        sliceBatchId,
      };
    });
  } catch (error) {
    if (error instanceof OrderServiceError) throw error;
    if (error instanceof BatchStockError) {
      throw new OrderServiceError(error.message, error.status);
    }
    throw error;
  }

  void dispatchOrderCreatedNotification({
    orderId: created.orderId,
    producerId: producer.id,
    memberId,
    batchId: created.sliceBatchId,
  }).catch((error) => {
    console.error("order created notification failed", error);
  });

  if (created.auctionsClosedByPurchase > 0) {
    const purchaseKind = isTradeChannel ? "Trade" : "Buy Now";
    void dispatchBidClosedByPurchaseNotification({
      producerId: producer.id,
      productName: product.name,
      batchId: created.sliceBatchId,
      purchaseKind,
    }).catch((error) => {
      console.error("bid closed by purchase notification failed", error);
    });
  }

  return {
    orderId: created.orderId,
    summary: created.summary,
  };
}

async function createMemberCase3ReadyNowOrder(
  memberId: string,
  member: { id: string; postalCode: string | null },
  body: CreateProductOrderBody,
  anchor: import("./case3-order-commit").Case3AnchorWithRelations,
  isTradeChannel: boolean,
) {
  const {
    lockAndValidateCase3AnchorInTx,
    reserveCase3PoolAndMaterializeHandoff,
  } = await import("./case3-order-commit");
  const { requireMtoPickupLocalDate } = await import("./mto-order-commit");

  const now = new Date();
  const pickupLocalDate = requireMtoPickupLocalDate(body.pickupLocalDate);

  const product = anchor.product;
  const producer = product.producer;
  if (!producer) {
    throw new OrderServiceError("Producer not found", 404);
  }

  const acceptTrade =
    product.channels.find((c) => c.channel === "trade")?.enabled ?? false;
  const buyNowPriceCents = readBuyNowPriceCents(product.channels);

  let unitPriceCents: number;
  if (isTradeChannel) {
    if (!acceptTrade) {
      throw new OrderServiceError("Trade is not enabled for this product.", 409);
    }
    unitPriceCents = 0;
  } else {
    if (buyNowPriceCents === null) {
      throw new OrderServiceError("Buy now is not enabled for this product.", 409);
    }
    unitPriceCents = buyNowPriceCents;
    assertBuyNowPaymentAllowed(
      body.paymentPreference,
      acceptTrade,
      body.memberNote,
    );
  }

  const deliveryConfig = serializeDeliveryConfig(
    producer.producerDeliveryConfig,
  );
  const effective = resolveEffectiveProductDelivery(product, deliveryConfig);

  if (body.fulfillmentMethod === "delivery") {
    if (!effective.deliveryAvailable) {
      throw new OrderServiceError(ORDER_DELIVERY_ITEMS_MESSAGE, 422);
    }
    const eligibility = evaluateDeliveryEligibilityWithFee(
      effective,
      member.postalCode,
    );
    if (eligibility.kind !== "eligible") {
      throw new OrderServiceError(ORDER_DELIVERY_ZIP_MESSAGE, 422);
    }
  }

  const deliveryFeeCents =
    body.fulfillmentMethod === "delivery"
      ? (effective.deliveryFeeCents ?? 0)
      : null;

  let created: {
    orderId: string;
    summary: ReturnType<typeof serializeOrderSummary>;
    auctionsClosedByPurchase: number;
    handoffBatchId: string;
  };

  try {
    created = await prisma.$transaction(async (tx) => {
      const { anchor: lockedAnchor, listingCloseAt } =
        await lockAndValidateCase3AnchorInTx(
          tx,
          anchor.id,
          pickupLocalDate,
          body.quantity,
          now,
        );

      const handoffBatchId = await reserveCase3PoolAndMaterializeHandoff(
        tx,
        lockedAnchor,
        pickupLocalDate,
        body.quantity,
        listingCloseAt,
        now,
      );

      const handoffBatch = await tx.batch.findUnique({
        where: { id: handoffBatchId },
        include: { pickupLocation: true },
      });
      if (!handoffBatch) {
        throw new OrderServiceError("Could not materialize pickup batch.", 500);
      }

      const existingActiveOrder = await tx.order.findFirst({
        where: {
          memberId,
          batchId: handoffBatchId,
          status: { in: ["ordered", "ready"] },
        },
        select: { id: true },
      });
      if (existingActiveOrder) {
        throw new OrderServiceError(ORDER_DUPLICATE_BATCH_MESSAGE, 409);
      }

      let auctionsClosedByPurchase = 0;
      if (isTradeChannel || body.saleChannel === "buy_now") {
        const auctionCancel = await cancelOpenAuctionsOnBatch(tx, handoffBatchId, now);
        auctionsClosedByPurchase = auctionCancel.auctionsCancelled;
      }

      const snapshot = buildPickupLocationSnapshot(
        handoffBatch.pickupLocation,
        handoffBatch,
      );

      const order = await tx.order.create({
        data: {
          memberId,
          producerId: producer.id,
          batchId: handoffBatchId,
          paymentPreference: body.paymentPreference,
          memberNote: body.memberNote?.trim() || null,
          saleChannel: body.saleChannel,
          fulfillmentMethod: body.fulfillmentMethod,
          pickupLocationSnapshot: snapshot as Prisma.InputJsonValue,
          deliveryFeeCents: deliveryFeeCents ?? null,
        },
      });

      const item = await tx.orderItem.create({
        data: {
          orderId: order.id,
          productId: product.id,
          quantity: body.quantity,
          unitPriceCents,
        },
      });

      return {
        orderId: order.id,
        summary: serializeOrderSummary(order, [item]),
        auctionsClosedByPurchase,
        handoffBatchId,
      };
    });
  } catch (error) {
    if (error instanceof OrderServiceError) throw error;
    if (error instanceof BatchStockError) {
      throw new OrderServiceError(error.message, error.status);
    }
    throw error;
  }

  void dispatchOrderCreatedNotification({
    orderId: created.orderId,
    producerId: producer.id,
    memberId,
    batchId: created.handoffBatchId,
  }).catch((error) => {
    console.error("order created notification failed", error);
  });

  if (created.auctionsClosedByPurchase > 0) {
    const purchaseKind = isTradeChannel ? "Trade" : "Buy Now";
    void dispatchBidClosedByPurchaseNotification({
      producerId: producer.id,
      productName: product.name,
      batchId: created.handoffBatchId,
      purchaseKind,
    }).catch((error) => {
      console.error("bid closed by purchase notification failed", error);
    });
  }

  return {
    orderId: created.orderId,
    summary: created.summary,
  };
}

/** @deprecated Use createMemberProductOrder */
export const createBuyNowOrder = createMemberProductOrder;
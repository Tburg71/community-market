import { Prisma } from "@prisma/client";

import { serializeDeliveryConfig } from "@/lib/delivery-config/serialize";
import { prisma } from "@/lib/db";
import { evaluateDeliveryEligibilityWithFee } from "@/lib/member/delivery-eligibility";

import { batchHasActiveBids } from "./active-bids";
import { OrderServiceError } from "./order-errors";
import { dispatchSkillsTradeOrderNotification } from "./order-notifications";
import { serializeOrderSummary } from "./serialize";
import {
  ORDER_ACTIVE_BID_MESSAGE,
  ORDER_DELIVERY_ITEMS_MESSAGE,
  ORDER_DELIVERY_ZIP_MESSAGE,
  ORDER_SKILLS_TRADE_EMPTY_MESSAGE,
  ORDER_SKILLS_TRADE_MULTI_PRODUCER_MESSAGE,
  ORDER_SKILLS_TRADE_NOTE_MESSAGE,
} from "./types";
import type { CreateSkillsTradeOrderBody } from "./order-validation";

export async function createMemberSkillsTradeOrder(
  memberId: string,
  body: CreateSkillsTradeOrderBody,
) {
  if (body.skillWantedIds.length === 0) {
    throw new OrderServiceError(ORDER_SKILLS_TRADE_EMPTY_MESSAGE, 422);
  }
  if (!body.memberNote.trim()) {
    throw new OrderServiceError(ORDER_SKILLS_TRADE_NOTE_MESSAGE, 422, {
      memberNote: ORDER_SKILLS_TRADE_NOTE_MESSAGE,
    });
  }

  const skills = await prisma.skillWanted.findMany({
    where: {
      id: { in: body.skillWantedIds },
      status: "active",
    },
    select: {
      id: true,
      producerId: true,
      skill: true,
    },
  });

  if (skills.length !== body.skillWantedIds.length) {
    throw new OrderServiceError(
      "One or more skills are no longer available.",
      422,
    );
  }

  const producerIds = new Set(skills.map((row) => row.producerId));
  if (producerIds.size !== 1) {
    throw new OrderServiceError(
      ORDER_SKILLS_TRADE_MULTI_PRODUCER_MESSAGE,
      422,
    );
  }

  const producerId = skills[0]!.producerId;

  const member = await prisma.person.findUnique({
    where: { id: memberId },
    select: { id: true, postalCode: true },
  });
  if (!member) {
    throw new OrderServiceError("Member not found", 404);
  }

  const producer = await prisma.person.findUnique({
    where: { id: producerId },
    include: { producerDeliveryConfig: true },
  });
  if (!producer) {
    throw new OrderServiceError("Producer not found", 404);
  }

  const deliveryConfig = serializeDeliveryConfig(producer.producerDeliveryConfig);
  const effectiveDelivery = {
    deliveryAvailable: deliveryConfig.deliveryAvailableDefault,
    deliveryRadiusZips: deliveryConfig.deliveryRadiusZips,
    deliveryFeeCents: deliveryConfig.deliveryFeeCents,
  };

  if (body.fulfillmentMethod === "delivery") {
    if (!effectiveDelivery.deliveryAvailable) {
      throw new OrderServiceError(ORDER_DELIVERY_ITEMS_MESSAGE, 422);
    }
    const eligibility = evaluateDeliveryEligibilityWithFee(
      effectiveDelivery,
      member.postalCode,
    );
    if (eligibility.kind !== "eligible") {
      throw new OrderServiceError(ORDER_DELIVERY_ZIP_MESSAGE, 422);
    }
  }

  const deliveryFeeCents =
    body.fulfillmentMethod === "delivery"
      ? (effectiveDelivery.deliveryFeeCents ?? 0)
      : null;

  let batchId: string | null = body.batchId?.trim() || null;
  let productId: string | null = body.productId?.trim() || null;

  if (productId) {
    const product = await prisma.product.findFirst({
      where: { id: productId, producerId, status: "active" },
      select: { id: true },
    });
    if (!product) {
      throw new OrderServiceError("Product not found for this producer.", 422);
    }
  } else {
    productId = null;
    batchId = null;
  }

  if (batchId) {
    if (!productId) {
      throw new OrderServiceError(
        "Product is required when a batch is specified.",
        422,
      );
    }
    const batch = await prisma.batch.findUnique({
      where: { id: batchId },
      select: { id: true, productId: true },
    });
    if (!batch || batch.productId !== productId) {
      throw new OrderServiceError("Batch not found for this product.", 422);
    }
  }

  let created: {
    orderId: string;
    summary: ReturnType<typeof serializeOrderSummary>;
    skillLabels: string[];
  };

  try {
    created = await prisma.$transaction(async (tx) => {
      if (batchId && (await batchHasActiveBids(tx, batchId))) {
        throw new OrderServiceError(ORDER_ACTIVE_BID_MESSAGE, 409);
      }

      const order = await tx.order.create({
        data: {
          memberId,
          producerId,
          batchId,
          paymentPreference: "trade",
          memberNote: body.memberNote.trim(),
          saleChannel: "trade",
          fulfillmentMethod: body.fulfillmentMethod,
          pickupLocationSnapshot: Prisma.JsonNull,
          deliveryFeeCents,
        },
      });

      await tx.orderSkillWanted.createMany({
        data: body.skillWantedIds.map((skillWantedId) => ({
          orderId: order.id,
          skillWantedId,
        })),
      });

      const items = [];
      if (productId) {
        const item = await tx.orderItem.create({
          data: {
            orderId: order.id,
            productId,
            quantity: 1,
            unitPriceCents: 0,
          },
        });
        items.push(item);
      }

      const skillRows = await tx.orderSkillWanted.findMany({
        where: { orderId: order.id },
        include: { skillWanted: { select: { skill: true } } },
      });

      return {
        orderId: order.id,
        summary: serializeOrderSummary(order, items),
        skillLabels: skillRows.map((row) => row.skillWanted.skill),
      };
    });
  } catch (error) {
    if (error instanceof OrderServiceError) throw error;
    throw error;
  }

  void dispatchSkillsTradeOrderNotification({
    orderId: created.orderId,
    producerId,
    memberId,
    skillLabels: created.skillLabels,
    memberNote: body.memberNote.trim(),
  }).catch((error) => {
    console.error("skills trade notification failed", error);
  });

  return {
    orderId: created.orderId,
    summary: created.summary,
  };
}
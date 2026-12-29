import type { Prisma } from "@prisma/client";

import { lockAuctionLifecycleRowForUpdate } from "@/lib/bid/auction-lock";
import { resolveEffectiveProductDelivery } from "@/lib/delivery-config/inheritance";
import { serializeDeliveryConfig } from "@/lib/delivery-config/serialize";
import { prisma } from "@/lib/db";
import { evaluateDeliveryEligibilityWithFee } from "@/lib/member/delivery-eligibility";
import { dispatchOrderCreatedNotification } from "@/lib/order/order-notifications";
import {
  ORDER_DELIVERY_ITEMS_MESSAGE,
  ORDER_DELIVERY_ZIP_MESSAGE,
  ORDER_DUPLICATE_BATCH_MESSAGE,
} from "@/lib/order/types";
import { buildPickupLocationSnapshot } from "@/lib/order/pickup-snapshot";
import { serializeOrderSummary } from "@/lib/order/serialize";

import { AuctionServiceError } from "./errors";
import type { ConfirmAuctionWinBody } from "./confirm-validation";
import {
  BID_CONFIRM_ALREADY_MESSAGE,
  BID_CONFIRM_EXPIRED_MESSAGE,
  BID_CONFIRM_NOT_CLOSED_MESSAGE,
  BID_CONFIRM_NOT_WINNER_MESSAGE,
} from "./types";

function confirmWindowDeadline(
  closedAt: Date,
  confirmWindowHours: number,
): Date {
  return new Date(closedAt.getTime() + confirmWindowHours * 3_600_000);
}

function auctionUnitPriceCents(
  amountCents: number,
  quantity: number,
): number {
  if (quantity < 1) {
    return amountCents;
  }
  return Math.floor(amountCents / quantity);
}

export async function confirmAuctionWin(
  memberId: string,
  auctionId: string,
  body: ConfirmAuctionWinBody,
  now: Date = new Date(),
) {
  try {
    return await prisma.$transaction(async (tx) => {
      const locked = await lockAuctionLifecycleRowForUpdate(tx, auctionId);
      if (!locked) {
        throw new AuctionServiceError("Not found", 404);
      }
      if (locked.status !== "closed") {
        throw new AuctionServiceError(BID_CONFIRM_NOT_CLOSED_MESSAGE, 422);
      }
      if (!locked.winning_bid_id || !locked.closed_ts) {
        throw new AuctionServiceError(BID_CONFIRM_NOT_WINNER_MESSAGE, 403);
      }

      const winningBid = await tx.bid.findUnique({
        where: { id: locked.winning_bid_id },
        select: {
          id: true,
          memberId: true,
          amountCents: true,
          status: true,
        },
      });
      if (!winningBid || winningBid.memberId !== memberId) {
        throw new AuctionServiceError(BID_CONFIRM_NOT_WINNER_MESSAGE, 403);
      }
      if (winningBid.status === "won") {
        throw new AuctionServiceError(BID_CONFIRM_ALREADY_MESSAGE, 422);
      }
      if (winningBid.status !== "provisional") {
        throw new AuctionServiceError(BID_CONFIRM_NOT_WINNER_MESSAGE, 403);
      }

      const deadline = confirmWindowDeadline(
        locked.closed_ts,
        locked.confirm_window_hours,
      );
      if (deadline.getTime() <= now.getTime()) {
        throw new AuctionServiceError(BID_CONFIRM_EXPIRED_MESSAGE, 422);
      }

      const existingOrder = await tx.order.findFirst({
        where: { winningBidId: winningBid.id },
        select: { id: true },
      });
      if (existingOrder) {
        throw new AuctionServiceError(BID_CONFIRM_ALREADY_MESSAGE, 422);
      }

      const batch = await tx.batch.findUnique({
        where: { id: locked.batch_id },
        include: {
          product: {
            include: {
              producer: { include: { producerDeliveryConfig: true } },
            },
          },
          pickupLocation: true,
        },
      });
      if (!batch?.product.producer) {
        throw new AuctionServiceError("Batch not found", 404);
      }

      const duplicateMemberOrder = await tx.order.findFirst({
        where: {
          memberId,
          batchId: batch.id,
          status: { in: ["ordered", "ready"] },
        },
        select: { id: true },
      });
      if (duplicateMemberOrder) {
        throw new AuctionServiceError(ORDER_DUPLICATE_BATCH_MESSAGE, 409);
      }

      const member = await tx.person.findUnique({
        where: { id: memberId },
        select: { postalCode: true },
      });
      if (!member) {
        throw new AuctionServiceError("Member not found", 404);
      }

      const producer = batch.product.producer;
      const deliveryConfig = serializeDeliveryConfig(
        producer.producerDeliveryConfig,
      );
      const effective = resolveEffectiveProductDelivery(
        batch.product,
        deliveryConfig,
      );

      if (body.fulfillmentMethod === "delivery") {
        if (!effective.deliveryAvailable) {
          throw new AuctionServiceError(ORDER_DELIVERY_ITEMS_MESSAGE, 422);
        }
        const eligibility = evaluateDeliveryEligibilityWithFee(
          effective,
          member.postalCode,
        );
        if (eligibility.kind !== "eligible") {
          throw new AuctionServiceError(ORDER_DELIVERY_ZIP_MESSAGE, 422);
        }
      }

      const deliveryFeeCents =
        body.fulfillmentMethod === "delivery"
          ? (effective.deliveryFeeCents ?? 0)
          : null;

      const snapshot = buildPickupLocationSnapshot(
        batch.pickupLocation,
        batch,
      );

      const unitPriceCents = auctionUnitPriceCents(
        winningBid.amountCents,
        locked.quantity,
      );

      const order = await tx.order.create({
        data: {
          memberId,
          producerId: producer.id,
          batchId: batch.id,
          paymentPreference: body.paymentPreference,
          memberNote: body.memberNote?.trim() || null,
          saleChannel: "auction",
          winningBidId: winningBid.id,
          fulfillmentMethod: body.fulfillmentMethod,
          pickupLocationSnapshot: snapshot as Prisma.InputJsonValue,
          deliveryFeeCents: deliveryFeeCents ?? null,
        },
      });

      const item = await tx.orderItem.create({
        data: {
          orderId: order.id,
          productId: batch.productId,
          quantity: locked.quantity,
          unitPriceCents,
        },
      });

      await tx.bid.update({
        where: { id: winningBid.id },
        data: { status: "won" },
      });

      return {
        orderId: order.id,
        summary: serializeOrderSummary(order, [item]),
      };
    });
  } catch (error) {
    if (error instanceof AuctionServiceError) {
      throw error;
    }
    if (
      error instanceof Error &&
      error.message.includes("Unique constraint") &&
      error.message.includes("winning_bid_id")
    ) {
      throw new AuctionServiceError(BID_CONFIRM_ALREADY_MESSAGE, 422);
    }
    throw error;
  }
}

export async function confirmAuctionWinWithNotify(
  memberId: string,
  auctionId: string,
  body: ConfirmAuctionWinBody,
  now?: Date,
) {
  const created = await confirmAuctionWin(memberId, auctionId, body, now);
  const batch = await prisma.order.findUnique({
    where: { id: created.orderId },
    select: { batchId: true, producerId: true, memberId: true },
  });
  if (batch) {
    void dispatchOrderCreatedNotification({
      orderId: created.orderId,
      producerId: batch.producerId,
      memberId: batch.memberId,
      batchId: batch.batchId,
    }).catch((error) => {
      console.error("order created notification failed", error);
    });
  }
  return created;
}
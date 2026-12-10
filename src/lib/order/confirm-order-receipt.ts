import type { PickedUpSource } from "@prisma/client";

import { prisma } from "@/lib/db";

import { dispatchOrderPickedUpTrustPrompts } from "./trust-sms-notifications";
import { maybeMarkBatchPickedUp } from "./maybe-complete-batch";
import { OrderServiceError } from "./order-errors";
import {
  canTransitionOrderToPickedUp,
  ORDER_MARK_PICKED_UP_BLOCKED_MESSAGE,
  ORDER_NOT_OWNED_MESSAGE,
  ORDER_TERMINAL_STATUS_MESSAGE,
} from "./order-transitions";

export type ConfirmOrderReceiptResult = {
  ref: string;
  status: "picked_up";
  pickedUpSource: PickedUpSource;
  alreadyComplete: boolean;
  batchCompleted: boolean;
};

export async function confirmBuyerOrderReceipt(
  memberId: string,
  orderRef: string,
  now: Date = new Date(),
): Promise<ConfirmOrderReceiptResult> {
  const order = await prisma.order.findUnique({
    where: { id: orderRef },
    select: {
      id: true,
      memberId: true,
      status: true,
      pickedUpSource: true,
      batchId: true,
    },
  });

  if (!order) {
    throw new OrderServiceError("Not found", 404);
  }

  if (order.memberId !== memberId) {
    throw new OrderServiceError(ORDER_NOT_OWNED_MESSAGE, 403);
  }

  if (order.status === "picked_up") {
    return {
      ref: order.id,
      status: "picked_up",
      pickedUpSource: order.pickedUpSource ?? "buyer",
      alreadyComplete: true,
      batchCompleted: false,
    };
  }

  if (order.status === "cancelled") {
    throw new OrderServiceError(ORDER_TERMINAL_STATUS_MESSAGE, 422);
  }

  if (!canTransitionOrderToPickedUp(order.status)) {
    throw new OrderServiceError(ORDER_MARK_PICKED_UP_BLOCKED_MESSAGE, 422);
  }

  let alreadyComplete = false;
  let batchCompleted = false;
  let pickedUpSource: PickedUpSource = "buyer";

  await prisma.$transaction(async (tx) => {
    const updated = await tx.order.updateMany({
      where: { id: order.id, status: "ready" },
      data: {
        status: "picked_up",
        pickedUpAt: now,
        pickedUpSource: "buyer",
      },
    });

    if (updated.count === 0) {
      const current = await tx.order.findUnique({
        where: { id: order.id },
        select: { status: true, pickedUpSource: true },
      });
      if (current?.status === "picked_up") {
        alreadyComplete = true;
        pickedUpSource = current.pickedUpSource ?? "buyer";
        return;
      }
      throw new OrderServiceError(ORDER_MARK_PICKED_UP_BLOCKED_MESSAGE, 422);
    }

    if (order.batchId) {
      batchCompleted = await maybeMarkBatchPickedUp(tx, order.batchId, now);
    }
  });

  if (!alreadyComplete) {
    void dispatchOrderPickedUpTrustPrompts({ orderId: order.id }).catch(
      (error) => {
        console.error("trust rating SMS failed", error);
      },
    );
  }

  return {
    ref: order.id,
    status: "picked_up",
    pickedUpSource,
    alreadyComplete,
    batchCompleted,
  };
}
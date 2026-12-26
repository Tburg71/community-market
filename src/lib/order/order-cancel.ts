import { prisma } from "@/lib/db";
import { releaseMtoDayCapForOrderBatch } from "@/lib/batch/mto-day-cap-reservation";
import { releaseBatchStock } from "@/lib/batch/stock-reservation";

import { OrderServiceError } from "./order-errors";
import {
  canMemberCancelOrder,
  ORDER_CANCEL_BLOCKED_MESSAGE,
} from "./order-member-display";
import { dispatchOrderCancelledNotification } from "./order-notifications";

export async function cancelMemberOrder(
  memberId: string,
  orderRef: string,
  now: Date = new Date(),
): Promise<{ ref: string; status: "cancelled" }> {
  const order = await prisma.order.findFirst({
    where: { id: orderRef, memberId },
    select: {
      id: true,
      status: true,
      batchId: true,
      producerId: true,
      items: { select: { quantity: true } },
      batch: { select: { status: true, closeAt: true } },
    },
  });

  if (!order) {
    throw new OrderServiceError("Not found", 404);
  }

  if (!canMemberCancelOrder(order, order.batch, now)) {
    throw new OrderServiceError(ORDER_CANCEL_BLOCKED_MESSAGE, 422);
  }

  const batchId = order.batchId;
  const units = order.items.reduce((sum, item) => sum + item.quantity, 0);

  await prisma.$transaction(async (tx) => {
    const updated = await tx.order.updateMany({
      where: { id: order.id, status: "ordered" },
      data: { status: "cancelled" },
    });
    if (updated.count === 0) {
      throw new OrderServiceError(ORDER_CANCEL_BLOCKED_MESSAGE, 422);
    }

    if (batchId && units > 0) {
      await releaseBatchStock(tx, batchId, units);
      await releaseMtoDayCapForOrderBatch(tx, batchId, units);
    }
  });

  void dispatchOrderCancelledNotification({
    orderId: order.id,
    producerId: order.producerId,
    memberId,
    batchId,
    cancelledBy: "member",
  });

  return { ref: order.id, status: "cancelled" };
}
import { prisma } from "@/lib/db";
import { releaseMtoDayCapForOrderBatch } from "@/lib/batch/mto-day-cap-reservation";
import { releaseBatchStock } from "@/lib/batch/stock-reservation";
import { dispatchOrderCancelledNotification } from "@/lib/order/order-notifications";

import type { ServiceError, ServiceOk } from "./service-types";

export async function adminCancelLinkedOrder(input: {
  orderId: string;
}): Promise<ServiceOk<{ orderId: string }> | ServiceError> {
  const order = await prisma.order.findUnique({
    where: { id: input.orderId },
    select: {
      id: true,
      status: true,
      batchId: true,
      memberId: true,
      producerId: true,
      items: { select: { quantity: true } },
    },
  });

  if (!order) {
    return { ok: false, status: 404, error: "Order not found" };
  }

  if (order.status !== "ordered" && order.status !== "ready") {
    return {
      ok: false,
      status: 422,
      error: "Only ordered or ready orders can be cancelled",
    };
  }

  const batchId = order.batchId;
  const units = order.items.reduce((sum, item) => sum + item.quantity, 0);

  await prisma.$transaction(async (tx) => {
    const updated = await tx.order.updateMany({
      where: { id: order.id, status: { in: ["ordered", "ready"] } },
      data: { status: "cancelled" },
    });
    if (updated.count === 0) {
      throw new Error("Order status changed during cancellation");
    }

    if (batchId && units > 0) {
      await releaseBatchStock(tx, batchId, units);
      await releaseMtoDayCapForOrderBatch(tx, batchId, units);
    }
  });

  void dispatchOrderCancelledNotification({
    orderId: order.id,
    producerId: order.producerId,
    memberId: order.memberId,
    batchId,
    cancelReason: undefined,
    cancelledBy: "producer",
  });

  return { ok: true, data: { orderId: order.id } };
}
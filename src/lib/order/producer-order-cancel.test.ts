import { beforeEach, describe, expect, it, vi } from "vitest";

import { ORDER_CANCEL_BLOCKED_MESSAGE } from "./order-member-display";
import { cancelProducerOrder } from "./producer-order-cancel";
import { dispatchOrderCancelledNotification } from "./order-notifications";

const {
  findFirst,
  updateMany,
  transaction,
  releaseBatchStock,
  releaseMtoDayCapForOrderBatch,
} = vi.hoisted(() => {
  const releaseBatchStock = vi.fn();
  const releaseMtoDayCapForOrderBatch = vi.fn();
  const findFirst = vi.fn();
  const updateMany = vi.fn();
  const transaction = vi.fn(async (fn: (tx: unknown) => Promise<unknown>) =>
    fn({ order: { updateMany } }),
  );
  return {
    findFirst,
    updateMany,
    transaction,
    releaseBatchStock,
    releaseMtoDayCapForOrderBatch,
  };
});

vi.mock("@/lib/batch/stock-reservation", () => ({
  releaseBatchStock: (...args: unknown[]) => releaseBatchStock(...args),
}));

vi.mock("@/lib/batch/mto-day-cap-reservation", () => ({
  releaseMtoDayCapForOrderBatch: (...args: unknown[]) =>
    releaseMtoDayCapForOrderBatch(...args),
}));

vi.mock("./order-notifications", () => ({
  dispatchOrderCancelledNotification: vi.fn().mockResolvedValue(undefined),
}));

vi.mock("@/lib/db", () => ({
  prisma: {
    order: { findFirst },
    $transaction: (...args: unknown[]) => transaction(...args),
  },
}));

const now = new Date("2026-12-10T12:00:00.000Z");
const closeFuture = new Date("2026-12-20T12:00:00.000Z");

describe("cancelProducerOrder", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    updateMany.mockResolvedValue({ count: 1 });
  });

  it("cancels ordered order while batch is open", async () => {
    findFirst.mockResolvedValue({
      id: "order_1",
      status: "ordered",
      batchId: "batch_1",
      memberId: "member_1",
      items: [{ quantity: 1 }],
      batch: { status: "open", closeAt: closeFuture },
    });

    const result = await cancelProducerOrder(
      "producer_1",
      "order_1",
      "out of stock",
      now,
    );
    expect(result.status).toBe("cancelled");
    expect(releaseBatchStock).toHaveBeenCalled();
    expect(dispatchOrderCancelledNotification).toHaveBeenCalledWith({
      orderId: "order_1",
      producerId: "producer_1",
      memberId: "member_1",
      batchId: "batch_1",
      cancelReason: "out of stock",
      cancelledBy: "producer",
    });
  });

  it("rejects cancel when ready (UC-SC-110)", async () => {
    findFirst.mockResolvedValue({
      id: "order_1",
      status: "ready",
      batchId: "batch_1",
      memberId: "member_1",
      items: [{ quantity: 1 }],
      batch: { status: "open", closeAt: closeFuture },
    });

    await expect(
      cancelProducerOrder("producer_1", "order_1", null, now),
    ).rejects.toMatchObject({
      message: ORDER_CANCEL_BLOCKED_MESSAGE,
      status: 422,
    });
  });
});
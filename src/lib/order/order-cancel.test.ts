import { beforeEach, describe, expect, it, vi } from "vitest";

import { OrderServiceError } from "./order-errors";
import { ORDER_CANCEL_BLOCKED_MESSAGE } from "./order-member-display";

const {
  releaseBatchStock,
  releaseMtoDayCapForOrderBatch,
  findFirst,
  updateMany,
  transaction,
} = vi.hoisted(() => {
  const releaseBatchStock = vi.fn();
  const releaseMtoDayCapForOrderBatch = vi.fn();
  const findFirst = vi.fn();
  const updateMany = vi.fn();
  const transaction = vi.fn(async (fn: (tx: unknown) => Promise<unknown>) =>
    fn({ order: { updateMany } }),
  );
  return {
    releaseBatchStock,
    releaseMtoDayCapForOrderBatch,
    findFirst,
    updateMany,
    transaction,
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

import { cancelMemberOrder } from "./order-cancel";
import { dispatchOrderCancelledNotification } from "./order-notifications";

const now = new Date("2026-12-10T12:00:00.000Z");
const closeFuture = new Date("2026-12-20T12:00:00.000Z");
const closePast = new Date("2026-12-01T12:00:00.000Z");

describe("cancelMemberOrder", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    updateMany.mockResolvedValue({ count: 1 });
  });

  it("cancels an ordered pickup while batch is open", async () => {
    findFirst.mockResolvedValue({
      id: "order_1",
      status: "ordered",
      batchId: "batch_1",
      producerId: "prod_1",
      items: [{ quantity: 2 }],
      batch: { status: "open", closeAt: closeFuture },
    });

    const result = await cancelMemberOrder("member_1", "order_1", now);

    expect(result).toEqual({ ref: "order_1", status: "cancelled" });
    expect(releaseBatchStock).toHaveBeenCalledWith(
      expect.anything(),
      "batch_1",
      2,
    );
    expect(releaseMtoDayCapForOrderBatch).toHaveBeenCalledWith(
      expect.anything(),
      "batch_1",
      2,
    );
    expect(dispatchOrderCancelledNotification).toHaveBeenCalledWith({
      orderId: "order_1",
      producerId: "prod_1",
      memberId: "member_1",
      batchId: "batch_1",
      cancelledBy: "member",
    });
  });

  it("rejects cancel when order is ready (UC-SC-110)", async () => {
    findFirst.mockResolvedValue({
      id: "order_1",
      status: "ready",
      batchId: "batch_1",
      producerId: "prod_1",
      items: [{ quantity: 1 }],
      batch: { status: "open", closeAt: closeFuture },
    });

    await expect(
      cancelMemberOrder("member_1", "order_1", now),
    ).rejects.toMatchObject({
      message: ORDER_CANCEL_BLOCKED_MESSAGE,
      status: 422,
    } satisfies Partial<OrderServiceError>);
    expect(transaction).not.toHaveBeenCalled();
  });

  it("rejects cancel after batch close (UC-SC-110)", async () => {
    findFirst.mockResolvedValue({
      id: "order_1",
      status: "ordered",
      batchId: "batch_1",
      producerId: "prod_1",
      items: [{ quantity: 1 }],
      batch: { status: "open", closeAt: closePast },
    });

    await expect(
      cancelMemberOrder("member_1", "order_1", now),
    ).rejects.toMatchObject({
      message: ORDER_CANCEL_BLOCKED_MESSAGE,
      status: 422,
    });
  });

  it("rejects cancel when batch status is closed", async () => {
    findFirst.mockResolvedValue({
      id: "order_1",
      status: "ordered",
      batchId: "batch_1",
      producerId: "prod_1",
      items: [{ quantity: 1 }],
      batch: { status: "closed", closeAt: closeFuture },
    });

    await expect(cancelMemberOrder("member_1", "order_1", now)).rejects.toEqual(
      expect.objectContaining({
        message: ORDER_CANCEL_BLOCKED_MESSAGE,
        status: 422,
      }),
    );
  });

  it("returns 404 when order belongs to another member (UC-SC-79)", async () => {
    findFirst.mockResolvedValue(null);

    await expect(
      cancelMemberOrder("member_2", "order_1", now),
    ).rejects.toMatchObject({
      status: 404,
    });
  });
});
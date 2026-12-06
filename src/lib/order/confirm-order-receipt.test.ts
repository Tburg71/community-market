import { beforeEach, describe, expect, it, vi } from "vitest";

import { OrderServiceError } from "./order-errors";
import { confirmBuyerOrderReceipt } from "./confirm-order-receipt";
import {
  ORDER_MARK_PICKED_UP_BLOCKED_MESSAGE,
  ORDER_NOT_OWNED_MESSAGE,
} from "./order-transitions";

const findUnique = vi.fn();
const updateMany = vi.fn();

vi.mock("./maybe-complete-batch", () => ({
  maybeMarkBatchPickedUp: vi.fn().mockResolvedValue(true),
}));

vi.mock("@/lib/db", () => ({
  prisma: {
    order: {
      findUnique: (...args: unknown[]) => findUnique(...args),
    },
    $transaction: async (fn: (tx: unknown) => Promise<unknown>) =>
      fn({
        order: {
          updateMany: (...args: unknown[]) => updateMany(...args),
          findUnique: (...args: unknown[]) => findUnique(...args),
        },
        batch: {
          findUnique: vi.fn(),
          update: vi.fn(),
        },
      }),
  },
}));

const now = new Date("2026-12-10T12:00:00.000Z");

describe("confirmBuyerOrderReceipt", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    updateMany.mockResolvedValue({ count: 1 });
  });

  it("sets picked_up_source = buyer (UC-B-15)", async () => {
    findUnique.mockResolvedValue({
      id: "order_1",
      memberId: "member_1",
      status: "ready",
      pickedUpSource: null,
      batchId: "batch_1",
    });

    const result = await confirmBuyerOrderReceipt("member_1", "order_1", now);

    expect(result.status).toBe("picked_up");
    expect(result.pickedUpSource).toBe("buyer");
    expect(result.alreadyComplete).toBe(false);
    expect(updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          status: "picked_up",
          pickedUpSource: "buyer",
        }),
      }),
    );
  });

  it("rejects another member (UC-SC-90)", async () => {
    findUnique.mockResolvedValue({
      id: "order_1",
      memberId: "member_1",
      status: "ready",
      pickedUpSource: null,
      batchId: null,
    });

    await expect(
      confirmBuyerOrderReceipt("member_2", "order_1", now),
    ).rejects.toMatchObject({
      message: ORDER_NOT_OWNED_MESSAGE,
      status: 403,
    } satisfies Partial<OrderServiceError>);
    expect(updateMany).not.toHaveBeenCalled();
  });

  it("rejects when order is not ready", async () => {
    findUnique.mockResolvedValue({
      id: "order_1",
      memberId: "member_1",
      status: "ordered",
      pickedUpSource: null,
      batchId: null,
    });

    await expect(
      confirmBuyerOrderReceipt("member_1", "order_1", now),
    ).rejects.toMatchObject({
      message: ORDER_MARK_PICKED_UP_BLOCKED_MESSAGE,
      status: 422,
    });
  });

  it("returns idempotently when already picked up", async () => {
    findUnique.mockResolvedValue({
      id: "order_1",
      memberId: "member_1",
      status: "picked_up",
      pickedUpSource: "auto",
      batchId: null,
    });

    const result = await confirmBuyerOrderReceipt("member_1", "order_1", now);

    expect(result.alreadyComplete).toBe(true);
    expect(result.pickedUpSource).toBe("auto");
    expect(updateMany).not.toHaveBeenCalled();
  });

  it("treats concurrent auto-confirm as idempotent success", async () => {
    findUnique
      .mockResolvedValueOnce({
        id: "order_1",
        memberId: "member_1",
        status: "ready",
        pickedUpSource: null,
        batchId: null,
      })
      .mockResolvedValueOnce({
        status: "picked_up",
        pickedUpSource: "auto",
      });

    updateMany.mockResolvedValue({ count: 0 });

    const result = await confirmBuyerOrderReceipt("member_1", "order_1", now);

    expect(result.alreadyComplete).toBe(true);
    expect(result.pickedUpSource).toBe("auto");
  });
});
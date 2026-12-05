import { beforeEach, describe, expect, it, vi } from "vitest";

import { OrderServiceError } from "./order-errors";
import {
  markProducerOrderPickedUp,
  updateProducerOrderSettledAmount,
} from "./mark-order-picked-up";
import { ORDER_MARK_PICKED_UP_BLOCKED_MESSAGE } from "./order-transitions";

const findFirst = vi.fn();
const updateMany = vi.fn();
const update = vi.fn();

vi.mock("./maybe-complete-batch", () => ({
  maybeMarkBatchPickedUp: vi.fn().mockResolvedValue(false),
}));

vi.mock("@/lib/db", () => ({
  prisma: {
    order: {
      findFirst: (...args: unknown[]) => findFirst(...args),
      update: (...args: unknown[]) => update(...args),
    },
    $transaction: async (fn: (tx: unknown) => Promise<unknown>) =>
      fn({
        order: {
          updateMany: (...args: unknown[]) => updateMany(...args),
          count: vi.fn().mockResolvedValue(0),
        },
        batch: {
          findUnique: vi.fn().mockResolvedValue({ id: "batch_1", status: "ready" }),
          update: vi.fn(),
        },
      }),
  },
}));

const now = new Date("2026-12-10T12:00:00.000Z");

describe("markProducerOrderPickedUp", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    updateMany.mockResolvedValue({ count: 1 });
  });

  it("marks ready order picked up with as_confirmed (null settled)", async () => {
    findFirst.mockResolvedValue({
      id: "order_1",
      status: "ready",
      pickedUpSource: null,
      settledAmountCents: null,
      settledNotes: null,
      batchId: "batch_1",
    });

    const result = await markProducerOrderPickedUp(
      "producer_1",
      "order_1",
      { kind: "as_confirmed" },
      now,
    );

    expect(result.status).toBe("picked_up");
    expect(result.pickedUpSource).toBe("producer");
    expect(result.settledAmountCents).toBeNull();
    expect(updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          status: "picked_up",
          pickedUpSource: "producer",
          settledAmountCents: null,
        }),
      }),
    );
  });

  it("stores different amount as cents (UC-P-19)", async () => {
    findFirst.mockResolvedValue({
      id: "order_1",
      status: "ready",
      pickedUpSource: null,
      settledAmountCents: null,
      settledNotes: null,
      batchId: null,
    });

    const result = await markProducerOrderPickedUp("producer_1", "order_1", {
      kind: "different_amount",
      amountCents: 600,
      settledNotes: "partial",
    });

    expect(result.settledAmountCents).toBe(600);
    expect(result.settledNotes).toBe("partial");
  });

  it("rejects mark picked up from ordered (UC-SC-15)", async () => {
    findFirst.mockResolvedValue({
      id: "order_1",
      status: "ordered",
      pickedUpSource: null,
      settledAmountCents: null,
      settledNotes: null,
      batchId: "batch_1",
    });

    await expect(
      markProducerOrderPickedUp(
        "producer_1",
        "order_1",
        { kind: "as_confirmed" },
        now,
      ),
    ).rejects.toMatchObject({
      message: ORDER_MARK_PICKED_UP_BLOCKED_MESSAGE,
      status: 422,
    });
    expect(updateMany).not.toHaveBeenCalled();
  });

  it("returns no-op when already picked up by buyer (UC-P-19 A2)", async () => {
    findFirst.mockResolvedValue({
      id: "order_1",
      status: "picked_up",
      pickedUpSource: "buyer",
      settledAmountCents: null,
      settledNotes: null,
      batchId: "batch_1",
    });

    const result = await markProducerOrderPickedUp(
      "producer_1",
      "order_1",
      { kind: "as_confirmed" },
      now,
    );

    expect(result.alreadyComplete).toBe(true);
    expect(result.pickedUpSource).toBe("buyer");
    expect(updateMany).not.toHaveBeenCalled();
  });

  it("returns 404 for another producer's order (UC-SC-93)", async () => {
    findFirst.mockResolvedValue(null);
    await expect(
      markProducerOrderPickedUp(
        "producer_2",
        "order_1",
        { kind: "as_confirmed" },
        now,
      ),
    ).rejects.toMatchObject({ status: 404 } satisfies Partial<OrderServiceError>);
  });
});

describe("updateProducerOrderSettledAmount", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    update.mockResolvedValue({});
  });

  it("updates settled amount on picked_up order (UC-P-20)", async () => {
    findFirst.mockResolvedValue({ id: "order_1", status: "picked_up" });

    const result = await updateProducerOrderSettledAmount("producer_1", "order_1", {
      kind: "different_amount",
      amountCents: 600,
    });

    expect(result.settledAmountCents).toBe(600);
    expect(update).toHaveBeenCalled();
  });

  it("rejects edit when order is not picked up", async () => {
    findFirst.mockResolvedValue({ id: "order_1", status: "ready" });

    await expect(
      updateProducerOrderSettledAmount("producer_1", "order_1", {
        kind: "as_confirmed",
      }),
    ).rejects.toMatchObject({ status: 422 });
  });
});
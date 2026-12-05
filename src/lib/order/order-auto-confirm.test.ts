import { beforeEach, describe, expect, it, vi } from "vitest";

import { runOrderAutoConfirmJob } from "./order-auto-confirm";

const systemConfigFindUnique = vi.fn();
const orderFindMany = vi.fn();
const updateMany = vi.fn();

vi.mock("./maybe-complete-batch", () => ({
  maybeMarkBatchPickedUp: vi.fn().mockResolvedValue(false),
}));

vi.mock("@/lib/db", () => ({
  prisma: {
    systemConfig: {
      findUnique: (...args: unknown[]) => systemConfigFindUnique(...args),
    },
    order: {
      findMany: (...args: unknown[]) => orderFindMany(...args),
    },
    $transaction: async (fn: (tx: unknown) => Promise<unknown>) =>
      fn({
        order: {
          updateMany: (...args: unknown[]) => updateMany(...args),
        },
        batch: {
          findUnique: vi.fn().mockResolvedValue({ id: "batch_1", status: "ready" }),
          update: vi.fn(),
        },
      }),
  },
}));

const now = new Date("2026-12-17T12:00:00.000Z");

describe("runOrderAutoConfirmJob", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    systemConfigFindUnique.mockResolvedValue({ orderAutoConfirmDays: 7 });
    updateMany.mockResolvedValue({ count: 1 });
  });

  it("auto-confirms ready orders past order_auto_confirm_days (UC-S-07)", async () => {
    orderFindMany.mockResolvedValue([
      { id: "order_1", batchId: "batch_1" },
    ]);

    const result = await runOrderAutoConfirmJob({ now });

    expect(result.confirmed).toBe(1);
    expect(result.skipped).toBe(0);
    expect(orderFindMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          status: "ready",
          batch: expect.objectContaining({
            status: "ready",
            readyActualAt: expect.objectContaining({
              lte: new Date("2026-12-10T12:00:00.000Z"),
            }),
          }),
        }),
      }),
    );
    expect(updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          status: "picked_up",
          pickedUpSource: "auto",
        }),
      }),
    );
  });

  it("skips orders already picked up (UC-SC-119)", async () => {
    orderFindMany.mockResolvedValue([
      { id: "order_1", batchId: "batch_1" },
    ]);
    updateMany.mockResolvedValue({ count: 0 });

    const result = await runOrderAutoConfirmJob({ now });

    expect(result.confirmed).toBe(0);
    expect(result.skipped).toBe(1);
  });
});
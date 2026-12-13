import { describe, expect, it, vi } from "vitest";

import {
  assertBatchPickupWindowForPickedUp,
  BATCH_PICKUP_WINDOW_NOT_STARTED_MESSAGE,
  BatchCompletionError,
  batchPickupWindowHasStarted,
  maybeMarkBatchPickedUp,
} from "./maybe-complete-batch";

describe("maybeMarkBatchPickedUp", () => {
  it("marks batch picked up when all orders are terminal", async () => {
    const batchUpdate = vi.fn();
    const tx = {
      batch: {
        findUnique: vi.fn().mockResolvedValue({
          id: "b1",
          status: "ready",
          effectivePickupWindow: { start_ts: "2026-12-01T12:00:00.000Z" },
        }),
        update: batchUpdate,
      },
      order: {
        count: vi
          .fn()
          .mockResolvedValueOnce(0)
          .mockResolvedValueOnce(2),
      },
    };

    const ok = await maybeMarkBatchPickedUp(
      tx as unknown as import("@prisma/client").Prisma.TransactionClient,
      "b1",
      new Date("2026-12-10T12:00:00.000Z"),
    );

    expect(ok).toBe(true);
    expect(batchUpdate).toHaveBeenCalledWith({
      where: { id: "b1" },
      data: {
        status: "picked_up",
        pickedUpAt: new Date("2026-12-10T12:00:00.000Z"),
      },
    });
  });

  it("skips when orders remain active", async () => {
    const batchUpdate = vi.fn();
    const tx = {
      batch: {
        findUnique: vi.fn().mockResolvedValue({
          id: "b1",
          status: "ready",
          effectivePickupWindow: { start_ts: "2026-12-01T12:00:00.000Z" },
        }),
        update: batchUpdate,
      },
      order: {
        count: vi.fn().mockResolvedValue(1),
      },
    };

    const ok = await maybeMarkBatchPickedUp(
      tx as unknown as import("@prisma/client").Prisma.TransactionClient,
      "b1",
      new Date(),
    );

    expect(ok).toBe(false);
    expect(batchUpdate).not.toHaveBeenCalled();
  });
});

describe("UC-SC-112 — reject batch picked_up before pickup window", () => {
  const window = {
    start_ts: "2026-12-20T15:00:00.000Z",
    end_ts: "2026-12-20T17:00:00.000Z",
  };

  it("batchPickupWindowHasStarted is false before start_ts", () => {
    expect(
      batchPickupWindowHasStarted(
        window,
        new Date("2026-12-20T14:59:59.999Z"),
      ),
    ).toBe(false);
    expect(
      batchPickupWindowHasStarted(window, new Date("2026-12-20T15:00:00.000Z")),
    ).toBe(true);
  });

  it("assertBatchPickupWindowForPickedUp throws 422 with spec message", () => {
    expect(() =>
      assertBatchPickupWindowForPickedUp(
        window,
        new Date("2026-12-19T12:00:00.000Z"),
      ),
    ).toThrow(BatchCompletionError);
    try {
      assertBatchPickupWindowForPickedUp(
        window,
        new Date("2026-12-19T12:00:00.000Z"),
      );
    } catch (error) {
      expect(error).toMatchObject({
        message: BATCH_PICKUP_WINDOW_NOT_STARTED_MESSAGE,
        status: 422,
      });
    }
  });

  it("maybeMarkBatchPickedUp does not transition batch before pickup window", async () => {
    const batchUpdate = vi.fn();
    const tx = {
      batch: {
        findUnique: vi.fn().mockResolvedValue({
          id: "b1",
          status: "ready",
          effectivePickupWindow: window,
        }),
        update: batchUpdate,
      },
      order: {
        count: vi
          .fn()
          .mockResolvedValueOnce(0)
          .mockResolvedValueOnce(1),
      },
    };

    const ok = await maybeMarkBatchPickedUp(
      tx as unknown as import("@prisma/client").Prisma.TransactionClient,
      "b1",
      new Date("2026-12-19T12:00:00.000Z"),
    );

    expect(ok).toBe(false);
    expect(batchUpdate).not.toHaveBeenCalled();
    expect(tx.order.count).not.toHaveBeenCalled();
  });
});
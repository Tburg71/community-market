import { describe, expect, it, vi } from "vitest";

import { maybeMarkBatchPickedUp } from "./maybe-complete-batch";

describe("maybeMarkBatchPickedUp", () => {
  it("marks batch picked up when all orders are terminal", async () => {
    const batchUpdate = vi.fn();
    const tx = {
      batch: {
        findUnique: vi.fn().mockResolvedValue({ id: "b1", status: "ready" }),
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
        findUnique: vi.fn().mockResolvedValue({ id: "b1", status: "ready" }),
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
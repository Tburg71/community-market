import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/db", () => ({
  prisma: {
    batch: {
      findMany: vi.fn(),
      updateMany: vi.fn(),
    },
  },
}));

vi.mock("./open-notifications", () => ({
  dispatchBatchOpenNotifications: vi.fn().mockResolvedValue({
    keywordAlertsDispatched: 2,
    productSubscriptionsDispatched: 1,
  }),
}));

vi.mock("@/lib/order/order-auto-confirm", () => ({
  runOrderAutoConfirmJob: vi.fn().mockResolvedValue({ confirmed: 0, skipped: 0 }),
}));

vi.mock("@/lib/auction/close-job", () => ({
  runAuctionCloseJob: vi.fn().mockResolvedValue({
    closed: 0,
    skipped: 0,
    withProvisionalWinner: 0,
    releasedStock: 0,
  }),
}));

vi.mock("@/lib/queue/promotion", () => ({
  promoteQueueEntriesForBatch: vi.fn().mockResolvedValue({ promoted: 0, skipped: 0 }),
}));

import { prisma } from "@/lib/db";

import { runOrderAutoConfirmJob } from "@/lib/order/order-auto-confirm";

import { runBatchLifecycleJobs } from "./lifecycle";
import { dispatchBatchOpenNotifications } from "./open-notifications";

describe("runBatchLifecycleJobs", () => {
  beforeEach(() => {
    vi.mocked(prisma.batch.findMany).mockReset();
    vi.mocked(prisma.batch.updateMany).mockReset();
    vi.mocked(dispatchBatchOpenNotifications).mockClear();
  });

  it("opens scheduled batches idempotently (UC-SC-120)", async () => {
    const now = new Date("2026-06-15T15:00:00.000Z");

    vi.mocked(prisma.batch.findMany)
      .mockResolvedValueOnce([
        {
          id: "b1",
          productId: "p1",
          product: { name: "Raw milk" },
        },
      ] as never)
      .mockResolvedValueOnce([] as never);

    vi.mocked(prisma.batch.updateMany).mockResolvedValue({ count: 1 });

    const first = await runBatchLifecycleJobs({ now });
    expect(first.opened).toBe(1);
    expect(dispatchBatchOpenNotifications).toHaveBeenCalledTimes(1);

    vi.mocked(prisma.batch.findMany)
      .mockResolvedValueOnce([
        {
          id: "b1",
          productId: "p1",
          product: { name: "Raw milk" },
        },
      ] as never)
      .mockResolvedValueOnce([] as never);

    vi.mocked(prisma.batch.updateMany).mockResolvedValue({ count: 0 });

    const second = await runBatchLifecycleJobs({ now });
    expect(second.opened).toBe(0);
    expect(second.skippedOpen).toBe(1);
    expect(dispatchBatchOpenNotifications).toHaveBeenCalledTimes(1);
  });

  it("runs order auto-confirm after batch transitions", async () => {
    const now = new Date("2026-06-16T15:00:00.000Z");

    vi.mocked(prisma.batch.findMany)
      .mockResolvedValueOnce([] as never)
      .mockResolvedValueOnce([] as never);

    await runBatchLifecycleJobs({ now });

    expect(runOrderAutoConfirmJob).toHaveBeenCalledWith({ now });
  });

  it("closes open batches at close_ts", async () => {
    const now = new Date("2026-06-16T15:00:00.000Z");

    vi.mocked(prisma.batch.findMany)
      .mockResolvedValueOnce([] as never)
      .mockResolvedValueOnce([{ id: "b2" }] as never);

    vi.mocked(prisma.batch.updateMany).mockResolvedValue({ count: 1 });

    const result = await runBatchLifecycleJobs({ now });
    expect(result.closed).toBe(1);
    expect(prisma.batch.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: "b2", status: "open" },
        data: { status: "closed" },
      }),
    );
  });
});
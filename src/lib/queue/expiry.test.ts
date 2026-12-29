import { beforeEach, describe, expect, it, vi } from "vitest";

const dispatchQueueExpiredNotification = vi.fn();

vi.mock("@/lib/db", () => ({
  prisma: {
    queueEntry: {
      findMany: vi.fn(),
      update: vi.fn(),
    },
    batch: { findMany: vi.fn() },
  },
}));

vi.mock("./notifications", () => ({
  dispatchQueueExpiredNotification: (...args: unknown[]) =>
    dispatchQueueExpiredNotification(...args),
}));

import { prisma } from "@/lib/db";

import { runQueueExpiryJob } from "./expiry";

describe("runQueueExpiryJob (UC-SC-114)", () => {
  const now = new Date("2026-06-15T12:00:00.000Z");
  const oldJoinedAt = new Date(now.getTime() - 31 * 24 * 60 * 60 * 1000);

  beforeEach(() => {
    vi.clearAllMocks();
    dispatchQueueExpiredNotification.mockResolvedValue(undefined);
    vi.mocked(prisma.queueEntry.update).mockResolvedValue({} as never);
  });

  it("expires stale specific-date entries with no matching batch and notifies member", async () => {
    const targetDate = new Date("2026-07-01T00:00:00.000Z");
    vi.mocked(prisma.queueEntry.findMany).mockResolvedValue([
      {
        id: "qe_1",
        memberId: "mem_1",
        productId: "prod_1",
        targetDate,
        joinedAt: oldJoinedAt,
        product: { id: "prod_1", name: "Honey" },
      },
    ] as never);
    vi.mocked(prisma.batch.findMany).mockResolvedValue([
      {
        productId: "prod_1",
        effectivePickupWindow: { start_ts: "2026-08-01T14:00:00.000Z" },
        pickupLocation: { state: "IL" },
      },
    ] as never);

    const result = await runQueueExpiryJob({ now });

    expect(result.expired).toBe(1);
    expect(prisma.queueEntry.update).toHaveBeenCalledWith({
      where: { id: "qe_1" },
      data: { status: "expired" },
    });
    expect(dispatchQueueExpiredNotification).toHaveBeenCalledWith(
      expect.objectContaining({
        memberId: "mem_1",
        productName: "Honey",
      }),
    );
  });

  it("skips entries when a batch matches the target pickup date", async () => {
    const targetDate = new Date("2026-07-04T00:00:00.000Z");
    vi.mocked(prisma.queueEntry.findMany).mockResolvedValue([
      {
        id: "qe_2",
        memberId: "mem_2",
        productId: "prod_2",
        targetDate,
        joinedAt: oldJoinedAt,
        product: { id: "prod_2", name: "Bread" },
      },
    ] as never);
    vi.mocked(prisma.batch.findMany).mockResolvedValue([
      {
        productId: "prod_2",
        effectivePickupWindow: { start_ts: "2026-07-04T15:00:00.000Z" },
        pickupLocation: { state: "IL" },
      },
    ] as never);

    const result = await runQueueExpiryJob({ now });

    expect(result.expired).toBe(0);
    expect(prisma.queueEntry.update).not.toHaveBeenCalled();
    expect(dispatchQueueExpiredNotification).not.toHaveBeenCalled();
  });

  it("returns zero when no candidates are past the 30-day cutoff", async () => {
    vi.mocked(prisma.queueEntry.findMany).mockResolvedValue([]);

    const result = await runQueueExpiryJob({ now });

    expect(result).toEqual({ expired: 0 });
    expect(prisma.batch.findMany).not.toHaveBeenCalled();
  });
});
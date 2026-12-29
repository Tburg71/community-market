import { describe, expect, it, vi, beforeEach } from "vitest";

vi.mock("@/lib/db", () => ({
  prisma: {
    product: { count: vi.fn(), findMany: vi.fn() },
    systemConfig: { findUnique: vi.fn().mockResolvedValue(null) },
    role: { findFirst: vi.fn() },
    $transaction: vi.fn(),
  },
}));

vi.mock("@/lib/sms/plan-notifications", () => ({
  dispatchProducerCapLifoNotification: vi.fn(),
}));

import { prisma } from "@/lib/db";

import { runProducerCapLifoPause } from "./lifo-cap-pause";

describe("runProducerCapLifoPause", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(prisma.product.count).mockResolvedValue(12);
    vi.mocked(prisma.product.findMany).mockResolvedValue([
      { id: "newest" },
      { id: "older" },
    ]);
    vi.mocked(prisma.role.findFirst).mockResolvedValue({
      personId: "founder_1",
    } as never);
    vi.mocked(prisma.$transaction).mockImplementation(async (fn) => {
      if (typeof fn === "function") {
        return fn({
          product: { update: vi.fn() },
          batch: { updateMany: vi.fn() },
          adminAction: { create: vi.fn() },
        } as never);
      }
    });
  });

  it("pauses newest active products first (LIFO)", async () => {
    const result = await runProducerCapLifoPause({
      producerId: "producer_1",
      trigger: "paid_through_lapsed",
    });
    expect(result.pausedCount).toBe(2);
    expect(prisma.product.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        orderBy: { createdAt: "desc" },
        take: 2,
      }),
    );
  });

  it("does nothing when within free cap", async () => {
    vi.mocked(prisma.product.count).mockResolvedValue(8);
    const result = await runProducerCapLifoPause({
      producerId: "producer_1",
      trigger: "sponsor_through_lapsed",
    });
    expect(result.pausedCount).toBe(0);
    expect(prisma.product.findMany).not.toHaveBeenCalled();
  });
});
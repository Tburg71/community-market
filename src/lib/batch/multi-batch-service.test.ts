import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/producer/capacity-limits", () => ({
  countNonTerminalBatchesForProduct: vi.fn().mockResolvedValue(0),
  resolveProducerCapacityContext: vi.fn().mockResolvedValue({
    batchLimit: 5,
    elevated: false,
  }),
}));

vi.mock("@/lib/db", () => ({
  prisma: {
    product: { findFirst: vi.fn() },
    pickupLocation: { findFirst: vi.fn() },
    $transaction: vi.fn(),
    batch: { create: vi.fn() },
  },
}));

import { prisma } from "@/lib/db";

import { BatchServiceError, createMultiBatches } from "./service";

const pickupHours = [
  { day_of_week: "wednesday" as const, start_time: "09:00", end_time: "12:00" },
];

describe("createMultiBatches", () => {
  beforeEach(() => {
    vi.mocked(prisma.product.findFirst).mockReset();
    vi.mocked(prisma.pickupLocation.findFirst).mockReset();
    vi.mocked(prisma.$transaction).mockReset();
  });

  it("returns preview only without persisting", async () => {
    vi.mocked(prisma.product.findFirst).mockResolvedValue({
      id: "p1",
      producerId: "prod1",
      status: "active",
    } as never);
    vi.mocked(prisma.pickupLocation.findFirst).mockResolvedValue({
      id: "l1",
      state: "IL",
      status: "active",
      pickupHours,
    } as never);

    const now = new Date("2026-12-02T18:00:00.000Z");
    vi.setSystemTime(now);

    const result = await createMultiBatches("prod1", {
      productId: "p1",
      pickupLocationId: "l1",
      mode: "batch",
      productionQuantity: 3,
      fromDate: "2026-12-10",
      toDate: "2026-12-12",
      frequency: "daily",
      closePattern: "24h_before",
      previewOnly: true,
    });

    expect(result.created).toHaveLength(0);
    expect(result.creationEventId).toBeNull();
    expect(result.validCount).toBeGreaterThan(0);
    expect(prisma.$transaction).not.toHaveBeenCalled();

    vi.useRealTimers();
  });

  it("returns single MTO offering preview for legacy single-location week create", async () => {
    vi.mocked(prisma.product.findFirst).mockResolvedValue({
      id: "p1",
      producerId: "prod1",
      status: "active",
    } as never);
    vi.mocked(prisma.pickupLocation.findFirst).mockResolvedValue({
      id: "l1",
      state: "IL",
      status: "active",
      pickupHours,
    } as never);

    const now = new Date("2026-12-02T18:00:00.000Z");
    vi.setSystemTime(now);

    const result = await createMultiBatches("prod1", {
      productId: "p1",
      pickupLocationId: "l1",
      mode: "made_to_order",
      leadTimeDays: 3,
      fromDate: "2026-12-10",
      toDate: "2026-12-20",
      closePattern: "60d_after_open",
      previewOnly: true,
    });

    expect(result.created).toHaveLength(0);
    expect(result.validCount).toBe(1);
    expect(result.preview[0]?.openAt).toBeTruthy();
    expect(result.preview[0]?.closeAt).toBeTruthy();
    expect(prisma.$transaction).not.toHaveBeenCalled();

    vi.useRealTimers();
  });

  it("rejects when no valid batches exist", async () => {
    vi.mocked(prisma.product.findFirst).mockResolvedValue({
      id: "p1",
      producerId: "prod1",
      status: "active",
    } as never);
    vi.mocked(prisma.pickupLocation.findFirst).mockResolvedValue({
      id: "l1",
      state: "IL",
      status: "active",
      pickupHours,
    } as never);

    const now = new Date("2026-12-02T18:00:00.000Z");
    vi.setSystemTime(now);

    await expect(
      createMultiBatches("prod1", {
        productId: "p1",
        pickupLocationId: "l1",
        mode: "batch",
        productionQuantity: 3,
        fromDate: "2026-12-02",
        toDate: "2026-12-02",
        frequency: "daily",
        closePattern: "24h_before",
      }),
    ).rejects.toMatchObject({
      status: 422,
    } satisfies Partial<BatchServiceError>);

    vi.useRealTimers();
  });
});
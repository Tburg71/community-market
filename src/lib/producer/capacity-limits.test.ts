import { describe, expect, it, vi, beforeEach } from "vitest";

vi.mock("@/lib/db", () => ({
  prisma: {
    systemConfig: { findUnique: vi.fn() },
    producerPlan: { findUnique: vi.fn() },
    product: { count: vi.fn() },
    batch: { count: vi.fn() },
  },
}));

import { prisma } from "@/lib/db";

import {
  assertCanAddActiveProduct,
  assertCanAddBatchForProduct,
  computeHasElevatedProducerLimits,
  loadProducerCapacityConfig,
} from "./capacity-limits";
import { ProducerCapacityError } from "./capacity-errors";

const now = new Date("2026-06-01T12:00:00.000Z");

describe("computeHasElevatedProducerLimits", () => {
  it("is true when sponsor_through is current", () => {
    expect(
      computeHasElevatedProducerLimits(
        {
          tier: "free",
          paidThrough: null,
          sponsorThrough: new Date("2026-12-01T00:00:00.000Z"),
        },
        now,
      ),
    ).toBe(true);
  });

  it("is true when paid tier and paid_through is current", () => {
    expect(
      computeHasElevatedProducerLimits(
        {
          tier: "paid",
          paidThrough: new Date("2026-12-01T00:00:00.000Z"),
          sponsorThrough: null,
        },
        now,
      ),
    ).toBe(true);
  });

  it("is false for paid tier with expired paid_through and no sponsor", () => {
    expect(
      computeHasElevatedProducerLimits(
        {
          tier: "paid",
          paidThrough: new Date("2026-01-01T00:00:00.000Z"),
          sponsorThrough: null,
        },
        now,
      ),
    ).toBe(false);
  });
});

describe("capacity enforcement", () => {
  beforeEach(() => {
    vi.mocked(prisma.systemConfig.findUnique).mockResolvedValue({
      producerFreeMaxActiveProducts: 10,
      producerPaidMaxActiveProducts: 50,
      producerFreeMaxBatchesPerProduct: 5,
      producerPaidMaxBatchesPerProduct: 10,
    } as never);
  });

  it("blocks active product when at free cap", async () => {
    vi.mocked(prisma.producerPlan.findUnique).mockResolvedValue({
      tier: "free",
      paidThrough: null,
      sponsorThrough: null,
    } as never);
    vi.mocked(prisma.product.count).mockResolvedValue(10);

    await expect(assertCanAddActiveProduct("p1", now)).rejects.toMatchObject({
      code: "producer_active_product_cap",
      limit: 10,
      count: 10,
      elevated: false,
    } satisfies Partial<ProducerCapacityError>);
  });

  it("blocks batch create when at per-product cap", async () => {
    vi.mocked(prisma.producerPlan.findUnique).mockResolvedValue({
      tier: "free",
      paidThrough: null,
      sponsorThrough: null,
    } as never);
    vi.mocked(prisma.batch.count).mockResolvedValue(5);

    await expect(
      assertCanAddBatchForProduct("p1", "prod1", 1, now),
    ).rejects.toMatchObject({
      code: "producer_batch_cap",
      limit: 5,
      count: 5,
    } satisfies Partial<ProducerCapacityError>);
  });

  it("uses elevated batch limit when sponsor_through is current", async () => {
    vi.mocked(prisma.producerPlan.findUnique).mockResolvedValue({
      tier: "free",
      paidThrough: null,
      sponsorThrough: new Date("2026-12-01T00:00:00.000Z"),
    } as never);
    vi.mocked(prisma.batch.count).mockResolvedValue(5);

    await expect(
      assertCanAddBatchForProduct("p1", "prod1", 1, now),
    ).resolves.toBeUndefined();
  });

  it("loads default capacity config values", async () => {
    vi.mocked(prisma.systemConfig.findUnique).mockResolvedValue(null);
    const config = await loadProducerCapacityConfig();
    expect(config.producerFreeMaxActiveProducts).toBe(10);
    expect(config.producerPaidMaxActiveProducts).toBe(50);
  });
});
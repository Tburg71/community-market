import { beforeEach, describe, expect, it, vi } from "vitest";

const prismaMocks = vi.hoisted(() => ({
  systemConfigFindUnique: vi.fn(),
  orderTrustRatingFindMany: vi.fn(),
  personFindMany: vi.fn(),
  personUpdateMany: vi.fn(),
}));

vi.mock("@/lib/db", () => ({
  prisma: {
    systemConfig: { findUnique: prismaMocks.systemConfigFindUnique },
    orderTrustRating: { findMany: prismaMocks.orderTrustRatingFindMany },
    person: {
      findMany: prismaMocks.personFindMany,
      updateMany: prismaMocks.personUpdateMany,
    },
  },
}));

import { recomputeTrustBadgeTiers } from "./recompute-trust-badges";

const defaultConfig = {
  id: 1,
  trustBadgeEstablishedMinWeighted: 3,
  trustBadgeTrustedMinWeighted: 10,
  trustBadgeEstablishedMinAverage: 40,
  trustBadgeTrustedMinAverage: 45,
  trustRatingWindowDays: 14,
};

function mutualOrderRatings(input: {
  orderId: string;
  producerId: string;
  buyerId: string;
  pickedUpAt: Date;
  score?: number;
}) {
  const score = input.score ?? 4;
  return [
    {
      orderId: input.orderId,
      raterId: input.buyerId,
      rateeId: input.producerId,
      score,
      voidedAt: null,
      order: { pickedUpAt: input.pickedUpAt },
    },
    {
      orderId: input.orderId,
      raterId: input.producerId,
      rateeId: input.buyerId,
      score,
      voidedAt: null,
      order: { pickedUpAt: input.pickedUpAt },
    },
  ];
}

describe("recomputeTrustBadgeTiers", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    prismaMocks.systemConfigFindUnique.mockResolvedValue(defaultConfig);
    prismaMocks.personFindMany.mockResolvedValue([]);
    prismaMocks.personUpdateMany.mockResolvedValue({ count: 0 });
  });

  it("throws when SystemConfig is missing", async () => {
    prismaMocks.systemConfigFindUnique.mockResolvedValue(null);

    await expect(recomputeTrustBadgeTiers()).rejects.toThrow(
      "SystemConfig row missing",
    );
  });

  it("queries only non-voided ratings (UC-SC-128)", async () => {
    prismaMocks.orderTrustRatingFindMany.mockResolvedValue([]);

    await recomputeTrustBadgeTiers(new Date("2026-06-01"));

    expect(prismaMocks.orderTrustRatingFindMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { voidedAt: null },
      }),
    );
  });

  it("ignores one-sided ratings before the window closes", async () => {
    const pickedUpAt = new Date("2026-01-01T12:00:00.000Z");
    const now = new Date("2026-01-10T12:00:00.000Z");
    prismaMocks.orderTrustRatingFindMany.mockResolvedValue([
      {
        orderId: "ord_1",
        raterId: "buyer_1",
        rateeId: "producer_1",
        score: 5,
        voidedAt: null,
        order: { pickedUpAt },
      },
    ]);

    const result = await recomputeTrustBadgeTiers(now);

    expect(result.personsUpdated).toBe(0);
    expect(prismaMocks.personUpdateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: "producer_1", trustBadgeTier: { not: "new" } },
        data: expect.objectContaining({ trustBadgeTier: "new" }),
      }),
    );
  });

  it("weights one-sided ratings at 0.5 after the window closes", async () => {
    const pickedUpAt = new Date("2026-01-01T12:00:00.000Z");
    const now = new Date("2026-01-20T12:00:00.000Z");
    prismaMocks.orderTrustRatingFindMany.mockResolvedValue([
      {
        orderId: "ord_1",
        raterId: "buyer_1",
        rateeId: "producer_1",
        score: 5,
        voidedAt: null,
        order: { pickedUpAt },
      },
    ]);
    prismaMocks.personUpdateMany.mockResolvedValue({ count: 0 });

    await recomputeTrustBadgeTiers(now);

    expect(prismaMocks.personUpdateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: "producer_1", trustBadgeTier: { not: "new" } },
      }),
    );
  });

  it("promotes a producer to established and counts tier updates", async () => {
    const pickedUpAt = new Date("2026-01-01T12:00:00.000Z");
    const now = new Date("2026-06-01T12:00:00.000Z");
    const ratings = [
      ...mutualOrderRatings({
        orderId: "ord_1",
        producerId: "producer_1",
        buyerId: "buyer_1",
        pickedUpAt,
      }),
      ...mutualOrderRatings({
        orderId: "ord_2",
        producerId: "producer_1",
        buyerId: "buyer_2",
        pickedUpAt,
      }),
      {
        orderId: "ord_3",
        raterId: "buyer_3",
        rateeId: "producer_1",
        score: 4,
        voidedAt: null,
        order: { pickedUpAt },
      },
      {
        orderId: "ord_3",
        raterId: "producer_1",
        rateeId: "buyer_3",
        score: 4,
        voidedAt: null,
        order: { pickedUpAt },
      },
    ];
    prismaMocks.orderTrustRatingFindMany.mockResolvedValue(ratings);
    prismaMocks.personFindMany.mockResolvedValue([
      { id: "producer_legacy" },
    ]);
    prismaMocks.personUpdateMany.mockImplementation(
      async (args: { where: { id: string } }) => {
        if (args.where.id === "producer_1") {
          return { count: 1 };
        }
        return { count: 0 };
      },
    );

    const result = await recomputeTrustBadgeTiers(now);

    expect(result.personsScanned).toBe(5);
    expect(result.personsUpdated).toBe(1);
    expect(prismaMocks.personUpdateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: "producer_1", trustBadgeTier: { not: "established" } },
        data: expect.objectContaining({ trustBadgeTier: "established" }),
      }),
    );
  });
});
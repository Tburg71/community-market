import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/db", () => ({
  prisma: {
    batchCapacityPool: { findUnique: vi.fn() },
  },
}));

import { prisma } from "@/lib/db";

import {
  deriveSharedGroupCloseAt,
  resolveEffectiveBatchAvailableQuantity,
} from "./capacity-pool";

describe("resolveEffectiveBatchAvailableQuantity", () => {
  beforeEach(() => {
    vi.mocked(prisma.batchCapacityPool.findUnique).mockReset();
  });

  it("returns pool stock when a capacity pool exists", async () => {
    vi.mocked(prisma.batchCapacityPool.findUnique).mockResolvedValue({
      availableQuantity: 7,
    } as never);

    await expect(
      resolveEffectiveBatchAvailableQuantity("evt_1", null),
    ).resolves.toBe(7);
  });

  it("falls back to row stock when no pool exists", async () => {
    vi.mocked(prisma.batchCapacityPool.findUnique).mockResolvedValue(null);

    await expect(
      resolveEffectiveBatchAvailableQuantity("evt_1", 3),
    ).resolves.toBe(3);
  });
});

describe("deriveSharedGroupCloseAt", () => {
  it("uses the earliest close time across rows", () => {
    const early = new Date("2026-12-01T10:00:00.000Z");
    const late = new Date("2026-12-03T10:00:00.000Z");
    expect(deriveSharedGroupCloseAt([late, early]).getTime()).toBe(
      early.getTime(),
    );
  });
});
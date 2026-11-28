import { beforeEach, describe, expect, it, vi } from "vitest";

import { findActiveBatchesForLocation } from "@/lib/pickup-location/service";

vi.mock("@/lib/db", () => ({
  prisma: {
    batch: {
      findMany: vi.fn(),
    },
  },
}));

import { prisma } from "@/lib/db";

describe("findActiveBatchesForLocation (UC-SC-62)", () => {
  beforeEach(() => {
    vi.mocked(prisma.batch.findMany).mockReset();
  });

  it("returns active batches blocking soft-delete", async () => {
    vi.mocked(prisma.batch.findMany).mockResolvedValue([
      {
        id: "batch_1",
        status: "open",
        productId: "prod_1",
      },
    ]);

    const batches = await findActiveBatchesForLocation("loc_1");
    expect(batches).toHaveLength(1);
    expect(prisma.batch.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          pickupLocationId: "loc_1",
          status: { in: ["scheduled", "open", "closed", "ready"] },
        }),
      }),
    );
  });
});
import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/db", () => ({
  prisma: {
    bid: {
      findMany: vi.fn(),
    },
  },
}));

import { prisma } from "@/lib/db";

import { countBidCollusionFlagPairs } from "./bid-collusion-flags";

const findMany = vi.mocked(prisma.bid.findMany);

describe("countBidCollusionFlagPairs", () => {
  beforeEach(() => {
    findMany.mockReset();
  });

  it("flags bidder-producer pairs meeting win and bad-order thresholds", async () => {
    findMany.mockResolvedValue([
      {
        id: "b1",
        memberId: "m1",
        ordersWon: [
          { id: "o1", status: "cancelled", producerId: "p1" },
          { id: "o2", status: "cancelled", producerId: "p1" },
          { id: "o3", status: "picked_up", producerId: "p1" },
        ],
      },
      {
        id: "b2",
        memberId: "m2",
        ordersWon: [
          { id: "o4", status: "ordered", producerId: "p1" },
          { id: "o5", status: "ready", producerId: "p1" },
        ],
      },
    ] as never);

    await expect(countBidCollusionFlagPairs(3, 2)).resolves.toBe(1);
  });

  it("returns zero when no pair meets thresholds", async () => {
    findMany.mockResolvedValue([
      {
        id: "b1",
        memberId: "m1",
        ordersWon: [{ id: "o1", status: "picked_up", producerId: "p1" }],
      },
    ] as never);

    await expect(countBidCollusionFlagPairs(3, 2)).resolves.toBe(0);
  });
});
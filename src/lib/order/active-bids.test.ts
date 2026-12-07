import { beforeEach, describe, expect, it, vi } from "vitest";

import { batchHasActiveBids } from "./active-bids";
import { batchIdsWithActiveBids } from "./batch-active-bid-flags";

function openAuctionTx(
  auctions: Array<{ id: string; batchId: string }>,
  bidCounts: Record<string, number>,
) {
  return {
    auction: {
      findMany: vi.fn(async (args: { where: { batchId: string | { in: string[] } } }) => {
        let rows = [...auctions];
        if (typeof args.where.batchId === "string") {
          rows = rows.filter((row) => row.batchId === args.where.batchId);
        } else {
          const allowed = new Set(args.where.batchId.in);
          rows = rows.filter((row) => allowed.has(row.batchId));
        }
        return rows.map((row) => ({ id: row.id }));
      }),
    },
    bid: {
      count: vi.fn(async (args: { where: { auctionId: { in: string[] } } }) => {
        const ids = args.where.auctionId.in;
        return ids.reduce((sum, id) => sum + (bidCounts[id] ?? 0), 0);
      }),
    },
  };
}

vi.mock("@/lib/db", () => ({
  prisma: {
    auction: { findMany: vi.fn() },
    bid: { groupBy: vi.fn() },
  },
}));

import { prisma } from "@/lib/db";

describe("batchHasActiveBids", () => {
  it("returns false when there is no open auction", async () => {
    const tx = openAuctionTx([], {});
    await expect(batchHasActiveBids(tx as never, "batch_1")).resolves.toBe(false);
  });

  it("returns false when open auction has no active bids", async () => {
    const tx = openAuctionTx([{ id: "auc_1", batchId: "batch_1" }], { auc_1: 0 });
    await expect(batchHasActiveBids(tx as never, "batch_1")).resolves.toBe(false);
  });

  it("returns true when open auction has active bids (UC-SC-23/24)", async () => {
    const tx = openAuctionTx([{ id: "auc_1", batchId: "batch_1" }], { auc_1: 2 });
    await expect(batchHasActiveBids(tx as never, "batch_1")).resolves.toBe(true);
  });

  it("returns false when auction is closed or cancelled (no open rows)", async () => {
    const tx = openAuctionTx([], { auc_1: 4 });
    await expect(batchHasActiveBids(tx as never, "batch_1")).resolves.toBe(false);
  });
});

describe("batchIdsWithActiveBids", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("returns batch ids that have open auctions with active bids", async () => {
    vi.mocked(prisma.auction.findMany).mockResolvedValue([
      { id: "auc_a", batchId: "batch_a" },
      { id: "auc_b", batchId: "batch_b" },
    ] as never);
    vi.mocked(prisma.bid.groupBy).mockResolvedValue([
      { auctionId: "auc_a", _count: { _all: 1 } },
    ] as never);

    const ids = await batchIdsWithActiveBids(["batch_a", "batch_b", "batch_c"]);
    expect(ids).toEqual(new Set(["batch_a"]));
  });

  it("returns empty set when no auctions exist", async () => {
    vi.mocked(prisma.auction.findMany).mockResolvedValue([] as never);
    const ids = await batchIdsWithActiveBids(["batch_a"]);
    expect(ids.size).toBe(0);
  });
});
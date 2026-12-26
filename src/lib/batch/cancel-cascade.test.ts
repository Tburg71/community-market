import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("./stock-reservation", () => ({
  releaseBatchStock: vi.fn().mockResolvedValue(undefined),
}));

vi.mock("./mto-day-cap-reservation", () => ({
  releaseMtoDayCapForOrderBatch: vi.fn().mockResolvedValue(undefined),
}));

import { releaseBatchStock } from "./stock-reservation";

import {
  cancelOpenAuctionsOnBatch,
  executeBatchCancelCascade,
} from "./cancel-cascade";

describe("cancelOpenAuctionsOnBatch", () => {
  beforeEach(() => {
    vi.mocked(releaseBatchStock).mockClear();
  });

  it("cancels open auctions, loses bids, and releases stock", async () => {
    const auctionUpdateMany = vi.fn().mockResolvedValue({ count: 1 });
    const bidUpdateMany = vi.fn().mockResolvedValue({ count: 2 });
    const auctionFindMany = vi
      .fn()
      .mockResolvedValue([{ id: "auc_1", quantity: 2 }]);

    const bidFindMany = vi
      .fn()
      .mockResolvedValue([
        { id: "bid_1", memberId: "mem_1" },
        { id: "bid_2", memberId: "mem_2" },
      ]);
    const tx = {
      auction: { findMany: auctionFindMany, updateMany: auctionUpdateMany },
      bid: { findMany: bidFindMany, updateMany: bidUpdateMany },
    };

    const result = await cancelOpenAuctionsOnBatch(
      tx as never,
      "batch_1",
      new Date("2026-06-01T12:00:00.000Z"),
    );

    expect(result).toEqual({
      auctionsCancelled: 1,
      bidsLost: 2,
      bidRecipients: [
        { memberId: "mem_1", bidId: "bid_1" },
        { memberId: "mem_2", bidId: "bid_2" },
      ],
    });
    expect(releaseBatchStock).toHaveBeenCalledWith(tx, "batch_1", 2);
    expect(auctionUpdateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ status: "cancelled" }),
      }),
    );
  });
});

describe("executeBatchCancelCascade", () => {
  beforeEach(() => {
    vi.mocked(releaseBatchStock).mockClear();
  });

  it("cascades orders, queue entries, and collects member ids", async () => {
    const tx = {
      auction: {
        findMany: vi
          .fn()
          .mockResolvedValueOnce([])
          .mockResolvedValueOnce([]),
        updateMany: vi.fn().mockResolvedValue({ count: 0 }),
      },
      bid: {
        findMany: vi.fn().mockResolvedValue([]),
        updateMany: vi.fn().mockResolvedValue({ count: 0 }),
      },
      order: {
        findMany: vi.fn().mockResolvedValue([
          {
            id: "ord_1",
            memberId: "mem_1",
            items: [{ quantity: 2 }],
          },
        ]),
        updateMany: vi.fn().mockResolvedValue({ count: 1 }),
      },
      queueEntry: {
        findMany: vi.fn().mockResolvedValue([
          { id: "q_1", memberId: "mem_2" },
        ]),
        updateMany: vi.fn().mockResolvedValue({ count: 1 }),
      },
    };

    const result = await executeBatchCancelCascade(tx as never, "batch_1");

    expect(result.ordersCancelled).toBe(1);
    expect(result.queueEntriesCancelled).toBe(1);
    expect(result.memberIds.sort()).toEqual(["mem_1", "mem_2"]);
    expect(releaseBatchStock).toHaveBeenCalledWith(tx, "batch_1", 2);
  });

  it("does not cancel picked_up orders (AGENTS.md cascade §14)", async () => {
    const orderFindMany = vi.fn().mockResolvedValue([]);
    const tx = {
      auction: {
        findMany: vi.fn().mockResolvedValue([]),
        updateMany: vi.fn().mockResolvedValue({ count: 0 }),
      },
      bid: {
        findMany: vi.fn().mockResolvedValue([]),
        updateMany: vi.fn().mockResolvedValue({ count: 0 }),
      },
      order: {
        findMany: orderFindMany,
        updateMany: vi.fn().mockResolvedValue({ count: 0 }),
      },
      queueEntry: {
        findMany: vi.fn().mockResolvedValue([]),
        updateMany: vi.fn().mockResolvedValue({ count: 0 }),
      },
    };

    const result = await executeBatchCancelCascade(tx as never, "batch_1");

    expect(result.ordersCancelled).toBe(0);
    expect(orderFindMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          batchId: "batch_1",
          status: { in: ["ordered", "ready"] },
        }),
      }),
    );
  });
});
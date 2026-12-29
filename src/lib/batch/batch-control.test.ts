import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/db", () => ({
  prisma: {
    batch: {
      findFirst: vi.fn(),
      update: vi.fn(),
      updateMany: vi.fn(),
      findUniqueOrThrow: vi.fn(),
    },
    $transaction: vi.fn(),
  },
}));

vi.mock("./cancel-cascade", () => ({
  cancelOpenAuctionsOnBatch: vi.fn().mockResolvedValue({
    auctionsCancelled: 1,
    bidsLost: 2,
    bidRecipients: [{ memberId: "mem_bid", bidId: "bid_1" }],
  }),
  executeBatchCancelCascade: vi.fn(),
}));

vi.mock("./cancel-notifications", () => ({
  dispatchBatchPauseAuctionNotifications: vi.fn().mockResolvedValue({
    biddersNotified: 2,
  }),
  dispatchBatchCancelNotifications: vi.fn().mockResolvedValue({
    memberIds: ["mem_1"],
    producerId: "prod_user",
    ordersCancelled: 1,
    queueEntriesCancelled: 0,
    auctionsCancelled: 0,
    biddersNotified: 0,
  }),
}));

import { prisma } from "@/lib/db";

import { pauseProducerBatch, cancelProducerBatch } from "./batch-control";
import { cancelOpenAuctionsOnBatch, executeBatchCancelCascade } from "./cancel-cascade";
import {
  dispatchBatchCancelNotifications,
  dispatchBatchPauseAuctionNotifications,
} from "./cancel-notifications";

const baseBatch = {
  id: "batch_1",
  productId: "prod_1",
  creationEventId: "evt",
  pickupLocationId: "loc",
  mode: "batch" as const,
  productionQuantity: 3,
  availableQuantity: 2,
  openAt: new Date(),
  closeAt: new Date(),
  readyAt: new Date(),
  effectivePickupWindow: {},
  pickupWindowOverride: null,
  paused: false,
  notes: null,
  status: "open" as const,
  createdAt: new Date(),
  readyActualAt: null,
  pickedUpAt: null,
  product: { id: "prod_1", name: "Eggs" },
  pickupLocation: {
    id: "loc",
    label: "Farm",
    city: "Springfield",
    postalCode: "62701",
    state: "IL",
  },
};

describe("pauseProducerBatch", () => {
  beforeEach(() => {
    vi.mocked(prisma.batch.findFirst).mockReset();
    vi.mocked(prisma.$transaction).mockReset();
    vi.mocked(cancelOpenAuctionsOnBatch).mockClear();
    vi.mocked(dispatchBatchPauseAuctionNotifications).mockClear();
  });

  it("pauses batch and cancels open auctions (UC-P-08)", async () => {
    vi.mocked(prisma.batch.findFirst).mockResolvedValue(baseBatch as never);

    vi.mocked(prisma.$transaction).mockImplementation(async (fn) => {
      const tx = {};
      const updated = { ...baseBatch, paused: true };
      return fn({
        ...tx,
        batch: {
          update: vi.fn().mockResolvedValue(updated),
        },
      } as never);
    });

    const result = await pauseProducerBatch("producer_1", "batch_1");

    expect(result.paused).toBe(true);
    expect(result.auctionsCancelled).toBe(1);
    expect(result.bidsLost).toBe(2);
    expect(dispatchBatchPauseAuctionNotifications).toHaveBeenCalledWith(
      "batch_1",
      2,
      [{ memberId: "mem_bid", bidId: "bid_1" }],
    );
  });

  it("rejects pause on cancelled batches (UC-SC-20)", async () => {
    vi.mocked(prisma.batch.findFirst).mockResolvedValue({
      ...baseBatch,
      status: "cancelled",
    } as never);

    await expect(pauseProducerBatch("producer_1", "batch_1")).rejects.toMatchObject({
      status: 422,
    });
  });
});

describe("cancelProducerBatch", () => {
  beforeEach(() => {
    vi.mocked(prisma.batch.findFirst).mockReset();
    vi.mocked(prisma.$transaction).mockReset();
    vi.mocked(executeBatchCancelCascade).mockReset();
    vi.mocked(dispatchBatchCancelNotifications).mockClear();
  });

  it("cancels batch after cascade", async () => {
    vi.mocked(prisma.batch.findFirst).mockResolvedValue(baseBatch as never);
    vi.mocked(executeBatchCancelCascade).mockResolvedValue({
      ordersCancelled: 1,
      queueEntriesCancelled: 0,
      auctionsCancelled: 0,
      bidsLost: 0,
      memberIds: ["mem_1"],
      bidRecipients: [],
    });

    vi.mocked(prisma.$transaction).mockImplementation(async (fn) => {
      return fn({
        batch: {
          updateMany: vi.fn().mockResolvedValue({ count: 1 }),
          findUniqueOrThrow: vi
            .fn()
            .mockResolvedValue({ ...baseBatch, status: "cancelled" }),
        },
      } as never);
    });

    const result = await cancelProducerBatch("producer_1", "batch_1");
    expect(result.batch.status).toBe("cancelled");
    expect(result.membersNotified).toBe(1);
    expect(executeBatchCancelCascade).toHaveBeenCalled();
    expect(dispatchBatchCancelNotifications).toHaveBeenCalledWith(
      "batch_1",
      "prod_1",
      expect.objectContaining({
        ordersCancelled: 1,
        memberIds: ["mem_1"],
      }),
    );
  });
});
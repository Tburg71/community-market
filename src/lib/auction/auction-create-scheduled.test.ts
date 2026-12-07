import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("./notifications", () => ({
  dispatchBidCancelledNotification: vi.fn(),
}));

type LockedRow = {
  id: string;
  mode: "batch";
  status: "scheduled" | "open";
  available_quantity: number;
  production_quantity: number;
  paused: boolean;
  close_ts: Date;
  open_ts: Date;
};

function createLockingBatchStore(initial: LockedRow) {
  let row = { ...initial };
  let held = false;
  const waiters: Array<() => void> = [];

  const acquire = async () => {
    while (held) {
      await new Promise<void>((resolve) => waiters.push(resolve));
    }
    held = true;
  };

  const release = () => {
    held = false;
    const next = waiters.shift();
    next?.();
  };

  const tx = {
    __releaseBatchRowLock: release,
    $queryRaw: vi.fn(async () => {
      await acquire();
      return [{ ...row }];
    }),
    batch: {
      findUnique: vi.fn(async () => ({
        mode: "batch",
        availableQuantity: row.available_quantity,
      })),
      update: vi.fn(
        async ({ data }: { data: { availableQuantity: number } }) => {
          try {
            row = { ...row, available_quantity: data.availableQuantity };
          } finally {
            release();
          }
        },
      ),
    },
    auction: {
      findFirst: vi.fn(async () => null),
      create: vi.fn(async (args: { data: { quantity: number } }) => ({
        id: "auction_scheduled",
        batchId: "batch_1",
        quantity: args.data.quantity,
        reserveCents: null,
        startsAt: new Date(),
        endsAt: new Date(Date.now() + 86_400_000),
        confirmWindowHours: 24,
        status: "open",
        closedAt: null,
        winningBidId: null,
        createdAt: new Date(),
      })),
    },
  };

  return { tx: tx as never, getRow: () => row };
}

const { batchCloseAt, endsAt, batchContext } = vi.hoisted(() => {
  const closeAt = new Date(Date.now() + 7 * 86_400_000);
  const ends = new Date(closeAt.getTime() - 48 * 3_600_000).toISOString();
  return {
    batchCloseAt: closeAt,
    endsAt: ends,
    batchContext: {
      id: "batch_1",
      mode: "batch" as const,
      closeAt,
      product: {
        id: "prod_1",
        name: "Milk",
        channels: [{ channel: "auction", enabled: true }],
      },
      pickupLocation: { state: "IL" },
    },
  };
});

vi.mock("@/lib/db", () => ({
  prisma: {
    systemConfig: {
      findUnique: vi.fn().mockResolvedValue({
        auctionMinConfirmWindowHours: 1,
        auctionConfirmWindowHoursDefault: 24,
      }),
    },
    batch: {
      findFirst: vi.fn().mockResolvedValue(batchContext),
    },
    $transaction: vi.fn(),
  },
}));

import { BATCH_PAUSED_MESSAGE } from "@/lib/batch/order-acceptance";
import { prisma } from "@/lib/db";

import { createProducerAuction } from "./service";
import { BID_INSUFFICIENT_STOCK_MESSAGE } from "./types";

describe("createProducerAuction on scheduled batches (UC-P-14)", () => {
  beforeEach(() => {
    vi.mocked(prisma.$transaction).mockReset();
  });

  it("reserves stock and creates auction when batch is still scheduled", async () => {
    const openFuture = new Date(Date.now() + 24 * 3_600_000);
    const { tx, getRow } = createLockingBatchStore({
      id: "batch_1",
      mode: "batch",
      status: "scheduled",
      available_quantity: 3,
      production_quantity: 3,
      paused: false,
      close_ts: batchCloseAt,
      open_ts: openFuture,
    });

    vi.mocked(prisma.$transaction).mockImplementation(async (fn) => fn(tx));

    const auction = await createProducerAuction("producer_1", {
      batchId: "batch_1",
      quantity: 2,
      endsAt,
      confirmWindowHours: 24,
    });

    expect(auction.quantity).toBe(2);
    expect(getRow().available_quantity).toBe(1);
  });

  it("surfaces paused rejection instead of insufficient stock", async () => {
    const { tx } = createLockingBatchStore({
      id: "batch_1",
      mode: "batch",
      status: "open",
      available_quantity: 3,
      production_quantity: 3,
      paused: true,
      close_ts: batchCloseAt,
      open_ts: new Date(Date.now() - 86_400_000),
    });

    vi.mocked(prisma.$transaction).mockImplementation(async (fn) => fn(tx));

    await expect(
      createProducerAuction("producer_1", {
        batchId: "batch_1",
        quantity: 2,
        endsAt,
        confirmWindowHours: 24,
      }),
    ).rejects.toMatchObject({
      message: BATCH_PAUSED_MESSAGE,
    });

    expect(BID_INSUFFICIENT_STOCK_MESSAGE).not.toBe(BATCH_PAUSED_MESSAGE);
  });
});
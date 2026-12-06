import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("./notifications", () => ({
  dispatchBidCancelledNotification: vi.fn(),
}));

type LockedRow = {
  id: string;
  mode: "batch";
  status: "open";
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
  let openAuctionCommitted = false;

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

  const auctionFindFirst = vi.fn(async () =>
    openAuctionCommitted ? { id: "auction_existing" } : null,
  );

  const auctionCreate = vi.fn(async (args: { data: { quantity: number } }) => {
    openAuctionCommitted = true;
    return {
      id: `auction_${args.data.quantity}`,
      batchId: "batch_1",
      quantity: args.data.quantity,
      reserveCents: 2000,
      startsAt: new Date(),
      endsAt: new Date(Date.now() + 86_400_000),
      confirmWindowHours: 24,
      status: "open",
      closedAt: null,
      winningBidId: null,
      createdAt: new Date(),
    };
  });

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
      findFirst: auctionFindFirst,
      create: auctionCreate,
    },
  };

  return { tx: tx as never, getRow: () => row, auctionCreate };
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

import { prisma } from "@/lib/db";

import { createProducerAuction } from "./service";
import {
  BID_EXISTING_OPEN_MESSAGE,
  BID_INSUFFICIENT_STOCK_MESSAGE,
  BID_QUANTITY_STOCK_MESSAGE,
} from "./types";

describe("createProducerAuction concurrency (UC-SC-98)", () => {
  beforeEach(() => {
    vi.mocked(prisma.$transaction).mockReset();
  });

  it("rejects a second opening when stock cannot cover both lots", async () => {
    const { tx, auctionCreate } = createLockingBatchStore({
      id: "batch_1",
      mode: "batch",
      status: "open",
      available_quantity: 3,
      production_quantity: 3,
      paused: false,
      close_ts: batchCloseAt,
      open_ts: new Date(Date.now() - 86_400_000),
    });

    vi.mocked(prisma.$transaction).mockImplementation(async (fn) => fn(tx));

    const body = {
      batchId: "batch_1",
      quantity: 2,
      reserveCents: 2000,
      endsAt,
      confirmWindowHours: 24,
    };

    const [first, second] = await Promise.allSettled([
      createProducerAuction("producer_1", body),
      createProducerAuction("producer_1", body),
    ]);

    const fulfilled = [first, second].filter((r) => r.status === "fulfilled");
    const rejected = [first, second].filter((r) => r.status === "rejected");

    expect(fulfilled).toHaveLength(1);
    expect(rejected).toHaveLength(1);
    const reason = (rejected[0] as PromiseRejectedResult).reason as {
      message: string;
    };
    expect([
      BID_INSUFFICIENT_STOCK_MESSAGE,
      BID_EXISTING_OPEN_MESSAGE,
      BID_QUANTITY_STOCK_MESSAGE(1),
    ]).toContain(reason.message);

    expect(auctionCreate).toHaveBeenCalledTimes(1);
  });
});
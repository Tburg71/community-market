import { beforeEach, describe, expect, it, vi } from "vitest";

const state = vi.hoisted(() => ({
  auction: {
    id: "a1",
    batch_id: "batch_1",
    status: "open" as "open" | "closed" | "cancelled",
    ends_ts: new Date("2026-06-10T17:59:00.000Z"),
    reserve_cents: 2000 as number | null,
    quantity: 2,
    confirm_window_hours: 24,
    closed_ts: null as Date | null,
    winning_bid_id: null as string | null,
  },
  bids: [] as Array<{
    id: string;
    auctionId: string;
    memberId: string;
    amountCents: number;
    placedAt: Date;
    status: string;
  }>,
  releasedQty: 0,
}));

vi.mock("@/lib/bid/auction-lock", () => ({
  lockAuctionLifecycleRowForUpdate: vi.fn(async () => ({ ...state.auction })),
}));

vi.mock("@/lib/auction/bid-close-notifications", () => ({
  notifyProvisionalBidWinner: vi.fn().mockResolvedValue(undefined),
  notifyNextProvisionalBidWinner: vi.fn().mockResolvedValue(undefined),
  notifyProducerBidNoWinner: vi.fn().mockResolvedValue(undefined),
}));

vi.mock("@/lib/batch/stock-reservation", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/batch/stock-reservation")>();
  return {
    ...actual,
    releaseBatchStock: vi.fn(async (_tx, _batchId, qty: number) => {
      state.releasedQty += qty;
    }),
  };
});

function makeTx() {
  return {
    bid: {
      findMany: vi.fn(async () =>
        state.bids.map((b) => ({
          id: b.id,
          memberId: b.memberId,
          amountCents: b.amountCents,
          placedAt: b.placedAt,
          status: b.status,
        })),
      ),
      findUnique: vi.fn(
        async ({ where }: { where: { id: string } }) =>
          state.bids.find((b) => b.id === where.id) ?? null,
      ),
      update: vi.fn(
        async ({
          where,
          data,
        }: {
          where: { id: string };
          data: { status: string };
        }) => {
          const bid = state.bids.find((b) => b.id === where.id);
          if (bid) bid.status = data.status;
        },
      ),
      updateMany: vi.fn(
        async ({
          where,
          data,
        }: {
          where: { auctionId?: string; status?: { in: string[] } };
          data: { status: string };
        }) => {
          for (const bid of state.bids) {
            if (where.status?.in && !where.status.in.includes(bid.status)) {
              continue;
            }
            bid.status = data.status;
          }
        },
      ),
    },
    auction: {
      update: vi.fn(
        async ({
          data,
        }: {
          data: Partial<{
            status: string;
            closedAt: Date;
            winningBidId: string | null;
          }>;
        }) => {
          if (data.status) {
            state.auction.status = data.status as typeof state.auction.status;
          }
          if (data.closedAt !== undefined) {
            state.auction.closed_ts = data.closedAt;
          }
          if (data.winningBidId !== undefined) {
            state.auction.winning_bid_id = data.winningBidId;
          }
        },
      ),
    },
    batch: {
      findUnique: vi.fn(async () => ({
        product: { name: "Butter", producerId: "producer_1" },
      })),
    },
  };
}

vi.mock("@/lib/db", () => ({
  prisma: {
    $transaction: vi.fn(async (fn: (tx: unknown) => unknown) => fn(makeTx())),
    auction: {
      findMany: vi.fn(async () => [{ id: "a1" }]),
    },
  },
}));

import { lockAuctionLifecycleRowForUpdate } from "@/lib/bid/auction-lock";

import { closeSingleAuctionAtEnd } from "./close-job";
import { expireSingleProvisionalWin } from "./confirm-expiry-job";

describe("auction close and expiry (UC-S-03, UC-S-04)", () => {
  beforeEach(() => {
    state.auction = {
      id: "a1",
      batch_id: "batch_1",
      status: "open",
      ends_ts: new Date("2026-06-10T17:59:00.000Z"),
      reserve_cents: 2000,
      quantity: 2,
      confirm_window_hours: 24,
      closed_ts: null,
      winning_bid_id: null,
    };
    state.bids = [];
    state.releasedQty = 0;
    vi.mocked(lockAuctionLifecycleRowForUpdate).mockImplementation(
      async () => ({ ...state.auction }),
    );
  });

  it("closes with provisional winner and keeps runner-up active for expiry", async () => {
    const now = new Date("2026-06-10T18:00:00.000Z");
    state.bids = [
      {
        id: "bid_high",
        auctionId: "a1",
        memberId: "m1",
        amountCents: 2500,
        placedAt: now,
        status: "active",
      },
      {
        id: "bid_low",
        auctionId: "a1",
        memberId: "m2",
        amountCents: 2100,
        placedAt: now,
        status: "active",
      },
    ];

    const result = await closeSingleAuctionAtEnd("a1", now);
    expect(result).toMatchObject({
      kind: "closed",
      provisionalWinner: true,
    });
    expect(state.bids.find((b) => b.id === "bid_high")?.status).toBe(
      "provisional",
    );
    expect(state.bids.find((b) => b.id === "bid_low")?.status).toBe("active");
  });

  it("releases stock when below reserve", async () => {
    const now = new Date("2026-06-10T18:00:00.000Z");
    state.bids = [
      {
        id: "bid_low",
        auctionId: "a1",
        memberId: "m1",
        amountCents: 1500,
        placedAt: now,
        status: "active",
      },
    ];

    await closeSingleAuctionAtEnd("a1", now);
    expect(state.releasedQty).toBe(2);
  });

  it("promotes next bidder after confirmation window lapses", async () => {
    const closedAt = new Date("2026-06-09T12:00:00.000Z");
    const now = new Date(closedAt.getTime() + 25 * 3_600_000);
    state.auction.status = "closed";
    state.auction.closed_ts = closedAt;
    state.auction.winning_bid_id = "bid_high";
    state.bids = [
      {
        id: "bid_high",
        auctionId: "a1",
        memberId: "m1",
        amountCents: 3000,
        placedAt: closedAt,
        status: "provisional",
      },
      {
        id: "bid_next",
        auctionId: "a1",
        memberId: "m2",
        amountCents: 2800,
        placedAt: closedAt,
        status: "active",
      },
    ];

    const result = await expireSingleProvisionalWin("a1", now);
    expect(result).toMatchObject({ kind: "lapsed", promoted: true });
    expect(state.bids.find((b) => b.id === "bid_next")?.status).toBe(
      "provisional",
    );
    expect(state.releasedQty).toBe(0);
  });
});
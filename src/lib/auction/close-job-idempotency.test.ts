import { beforeEach, describe, expect, it, vi } from "vitest";

const state = vi.hoisted(() => ({
  auction: {
    id: "a1",
    batch_id: "batch_1",
    status: "open" as "open" | "closed",
    ends_ts: new Date("2026-06-10T17:59:00.000Z"),
    reserve_cents: 5000 as number | null,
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
}));

const releaseBatchStock = vi.hoisted(() => vi.fn().mockResolvedValue(undefined));

vi.mock("@/lib/bid/auction-lock", () => ({
  lockAuctionLifecycleRowForUpdate: vi.fn(async () => ({ ...state.auction })),
}));

vi.mock("@/lib/auction/bid-close-notifications", () => ({
  notifyProvisionalBidWinner: vi.fn().mockResolvedValue(undefined),
  notifyProducerBidNoWinner: vi.fn().mockResolvedValue(undefined),
}));

vi.mock("@/lib/batch/stock-reservation", () => ({
  releaseBatchStock,
}));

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
      update: vi.fn(),
      updateMany: vi.fn(async () => ({ count: 0 })),
    },
    auction: {
      update: vi.fn(async ({ data }: { data: { status?: string } }) => {
        if (data.status) {
          state.auction.status = data.status as typeof state.auction.status;
        }
      }),
    },
    batch: {
      findUnique: vi.fn(async () => ({
        product: { name: "Eggs", producerId: "p1" },
      })),
    },
  };
}

vi.mock("@/lib/db", () => ({
  prisma: {
    $transaction: vi.fn(async (fn: (tx: ReturnType<typeof makeTx>) => unknown) =>
      fn(makeTx()),
    ),
  },
}));

describe("UC-SC-118 — auction close stock release idempotency", () => {
  beforeEach(() => {
    state.auction = {
      id: "a1",
      batch_id: "batch_1",
      status: "open",
      ends_ts: new Date("2026-06-10T17:59:00.000Z"),
      reserve_cents: 5000,
      quantity: 2,
      confirm_window_hours: 24,
      closed_ts: null,
      winning_bid_id: null,
    };
    state.bids = [];
    releaseBatchStock.mockClear();
  });

  it("closeSingleAuctionAtEnd releases stock once; second run skips without releasing again", async () => {
    const { closeSingleAuctionAtEnd } = await import("./close-job");
    const now = new Date("2026-06-10T18:00:00.000Z");

    const first = await closeSingleAuctionAtEnd("a1", now);
    expect(first).toEqual({
      kind: "closed",
      provisionalWinner: false,
      releasedStock: true,
    });
    expect(releaseBatchStock).toHaveBeenCalledTimes(1);
    expect(releaseBatchStock).toHaveBeenCalledWith(
      expect.anything(),
      "batch_1",
      2,
    );

    state.auction.status = "closed";

    const second = await closeSingleAuctionAtEnd("a1", now);
    expect(second).toEqual({ kind: "skipped" });
    expect(releaseBatchStock).toHaveBeenCalledTimes(1);
  });
});
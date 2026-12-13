import { beforeEach, describe, expect, it, vi } from "vitest";

const lockAuctionRowForUpdate = vi.fn();

vi.mock("@/lib/bid/auction-lock", () => ({
  lockAuctionRowForUpdate: (...args: unknown[]) => lockAuctionRowForUpdate(...args),
}));

vi.mock("@/lib/bid/notifications", () => ({
  dispatchBidHighNotification: vi.fn(),
}));

vi.mock("@/lib/db", () => ({
  prisma: {
    $transaction: vi.fn(),
    systemConfig: { findUnique: vi.fn() },
    bid: { findFirst: vi.fn() },
    person: { findUnique: vi.fn() },
  },
}));

import { prisma } from "@/lib/db";

import { BidServiceError } from "./errors";
import { placeMemberBid } from "./service";
import { BID_ENDED_MESSAGE } from "./types";

describe("placeMemberBid", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(prisma.systemConfig.findUnique).mockResolvedValue({
      auctionBidMinimumCents: 100,
    } as never);
    vi.mocked(prisma.$transaction).mockImplementation(async (fn) =>
      fn({
        $queryRaw: vi.fn(),
        bid: {
          findFirst: vi.fn().mockResolvedValue(null),
          updateMany: vi.fn(),
          create: vi.fn(),
        },
      } as never),
    );
  });

  it("rejects bids after ends_ts before close job runs (UC-SC-109)", async () => {
    const endsAt = new Date("2026-06-01T10:00:00.000Z");
    const now = new Date("2026-06-01T12:00:00.000Z");

    lockAuctionRowForUpdate.mockResolvedValue({
      id: "auction_1",
      batch_id: "batch_1",
      status: "open",
      ends_ts: endsAt,
      reserve_cents: null,
    });

    const error = await placeMemberBid(
      "member_1",
      { auctionId: "auction_1", amountCents: 2500 },
      now,
    ).catch((e: unknown) => e);

    expect(error).toBeInstanceOf(BidServiceError);
    expect(error).toMatchObject({
      message: BID_ENDED_MESSAGE,
      status: 409,
    });
  });
});
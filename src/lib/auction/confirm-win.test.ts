import { beforeEach, describe, expect, it, vi } from "vitest";

import { AuctionServiceError } from "./errors";
import { BID_CONFIRM_NOT_WINNER_MESSAGE } from "./types";

const lockAuctionLifecycleRowForUpdate = vi.fn();
const bidFindUnique = vi.fn();

vi.mock("@/lib/bid/auction-lock", () => ({
  lockAuctionLifecycleRowForUpdate: (...args: unknown[]) =>
    lockAuctionLifecycleRowForUpdate(...args),
}));

vi.mock("@/lib/db", () => ({
  prisma: {
    $transaction: vi.fn(
      async (fn: (tx: unknown) => Promise<unknown>) =>
        fn({
          bid: { findUnique: bidFindUnique },
        }),
    ),
  },
}));

import { confirmAuctionWin } from "./confirm-win";

const confirmBody = {
  fulfillmentMethod: "pickup" as const,
  paymentPreference: "cash" as const,
};

const closedAt = new Date("2026-06-10T18:00:00.000Z");
const now = new Date("2026-06-10T19:00:00.000Z");

type ConfirmIdorCase = {
  label: string;
  memberId: string;
  locked: {
    status: string;
    winning_bid_id: string | null;
    closed_ts: Date | null;
    confirm_window_hours: number;
    batch_id: string;
  } | null;
  winningBid: {
    id: string;
    memberId: string;
    amountCents: number;
    status: string;
  } | null;
};

const idorCases: ConfirmIdorCase[] = [
  {
    label: "winning bid belongs to another member",
    memberId: "member_loser",
    locked: {
      status: "closed",
      winning_bid_id: "bid_winner",
      closed_ts: closedAt,
      confirm_window_hours: 24,
      batch_id: "batch_1",
    },
    winningBid: {
      id: "bid_winner",
      memberId: "member_winner",
      amountCents: 2500,
      status: "provisional",
    },
  },
  {
    label: "auction closed with no winning bid",
    memberId: "member_any",
    locked: {
      status: "closed",
      winning_bid_id: null,
      closed_ts: closedAt,
      confirm_window_hours: 24,
      batch_id: "batch_1",
    },
    winningBid: null,
  },
  {
    label: "bid is not provisional",
    memberId: "member_winner",
    locked: {
      status: "closed",
      winning_bid_id: "bid_winner",
      closed_ts: closedAt,
      confirm_window_hours: 24,
      batch_id: "batch_1",
    },
    winningBid: {
      id: "bid_winner",
      memberId: "member_winner",
      amountCents: 2500,
      status: "outbid",
    },
  },
];

describe("confirmAuctionWin authorization (UC-SC-91)", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it.each(idorCases)(
    "rejects non-winner confirm: $label",
    async ({ memberId, locked, winningBid }) => {
      lockAuctionLifecycleRowForUpdate.mockResolvedValue(locked);
      bidFindUnique.mockResolvedValue(winningBid);

      await expect(
        confirmAuctionWin(memberId, "auction_1", confirmBody, now),
      ).rejects.toMatchObject({
        message: BID_CONFIRM_NOT_WINNER_MESSAGE,
        status: 403,
      } satisfies Partial<AuctionServiceError>);
    },
  );
});
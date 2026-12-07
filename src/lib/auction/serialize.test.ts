import { describe, expect, it } from "vitest";

import { serializeProducerAuctionWithBids } from "./serialize";

describe("serializeProducerAuctionWithBids (producer-only)", () => {
  const auction = {
    id: "auc_1",
    batchId: "batch_1",
    quantity: 2,
    reserveCents: 500,
    startsAt: new Date("2026-06-01T12:00:00.000Z"),
    endsAt: new Date("2026-06-02T12:00:00.000Z"),
    confirmWindowHours: 24,
    status: "open" as const,
    closedAt: null,
    winningBidId: null,
    createdAt: new Date("2026-06-01T12:00:00.000Z"),
    updatedAt: new Date("2026-06-01T12:00:00.000Z"),
  };

  it("includes memberId and displayName on each producer bid row", () => {
    const placedAt = new Date("2026-06-01T14:00:00.000Z");
    const result = serializeProducerAuctionWithBids(auction, [
      {
        id: "bid_high",
        amountCents: 2_500,
        placedAt,
        status: "active",
        memberId: "person_abc",
        member: { displayName: "Alex Rivera" },
      },
      {
        id: "bid_low",
        amountCents: 2_000,
        placedAt: new Date("2026-06-01T15:00:00.000Z"),
        status: "active",
        memberId: "person_xyz",
        member: { displayName: "Jordan Lee" },
      },
    ]);

    expect(result.bids).toHaveLength(2);
    expect(result.bids[0]).toMatchObject({
      rank: 1,
      memberId: "person_abc",
      displayName: "Alex Rivera",
      amountCents: 2_500,
    });
    expect(result.bids[1]).toMatchObject({
      rank: 2,
      memberId: "person_xyz",
      displayName: "Jordan Lee",
    });
  });

  it("uses Member when display name is missing", () => {
    const result = serializeProducerAuctionWithBids(auction, [
      {
        id: "bid_1",
        amountCents: 1_000,
        placedAt: new Date("2026-06-01T14:00:00.000Z"),
        status: "active",
        memberId: "person_no_name",
        member: { displayName: "   " },
      },
      {
        id: "bid_2",
        amountCents: 900,
        placedAt: new Date("2026-06-01T15:00:00.000Z"),
        status: "lost",
        memberId: "person_null_member",
        member: null,
      },
    ]);

    expect(result.bids[0]?.displayName).toBe("Member");
    expect(result.bids[1]?.displayName).toBe("Member");
    expect(result.bids[0]?.memberId).toBe("person_no_name");
  });
});
import { beforeEach, describe, expect, it, vi } from "vitest";

const sendTransactionalSms = vi.fn();
const sendMarketingSms = vi.fn();

vi.mock("@/lib/sms/send-transactional", () => ({
  sendTransactionalSms: (...args: unknown[]) => sendTransactionalSms(...args),
}));

vi.mock("@/lib/sms/outbound", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/sms/outbound")>();
  return {
    ...actual,
    sendMarketingSms: (...args: unknown[]) => sendMarketingSms(...args),
  };
});

vi.mock("@/lib/db", () => ({
  prisma: {
    person: { findUnique: vi.fn() },
    auction: { findUnique: vi.fn() },
  },
}));

import { prisma } from "@/lib/db";

import { dispatchBidHighNotification } from "./notifications";

describe("dispatchBidHighNotification", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    sendTransactionalSms.mockResolvedValue(undefined);
    sendMarketingSms.mockResolvedValue("failed");
    vi.mocked(prisma.auction.findUnique).mockResolvedValue({
      batch: { product: { name: "Pastured pork share" } },
    } as never);
    vi.mocked(prisma.person.findUnique)
      .mockResolvedValueOnce({
        phoneE164: "+15559876543",
        smsOptIn: false,
      } as never)
      .mockResolvedValueOnce({
        displayName: "Jamie Lee",
      } as never);
  });

  it("sends transactional SMS when marketing opt-out is set (UC-S-11)", async () => {
    await dispatchBidHighNotification({
      auctionId: "auction_1",
      batchId: "batch_1",
      amountCents: 12_500,
      producerId: "producer_1",
      memberId: "member_1",
    });

    expect(sendTransactionalSms).toHaveBeenCalledOnce();
    expect(sendTransactionalSms).toHaveBeenCalledWith(
      expect.objectContaining({
        to: "+15559876543",
        personId: "producer_1",
        templateKey: "bid_high",
        body: expect.stringContaining("Pastured pork share"),
      }),
    );
    expect(sendMarketingSms).not.toHaveBeenCalled();
  });
});
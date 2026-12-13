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
  },
}));

import { prisma } from "@/lib/db";

import { notifyProvisionalBidWinner } from "./bid-close-notifications";

describe("notifyProvisionalBidWinner", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    sendTransactionalSms.mockResolvedValue(undefined);
    sendMarketingSms.mockResolvedValue("failed");
    vi.mocked(prisma.person.findUnique).mockResolvedValue({
      phoneE164: "+15551112222",
      smsOptIn: false,
    } as never);
  });

  it("sends transactional SMS when marketing opt-out is set (UC-S-11)", async () => {
    await notifyProvisionalBidWinner({
      memberId: "member_winner",
      bidId: "bid_1",
      productName: "Grass-fed beef",
      amountCents: 20_000,
      confirmWindowHours: 24,
    });

    expect(sendTransactionalSms).toHaveBeenCalledOnce();
    expect(sendTransactionalSms).toHaveBeenCalledWith(
      expect.objectContaining({
        to: "+15551112222",
        personId: "member_winner",
        templateKey: "bid_closed_provisional_winner",
        body: expect.stringContaining("Grass-fed beef"),
      }),
    );
    expect(sendMarketingSms).not.toHaveBeenCalled();
  });
});
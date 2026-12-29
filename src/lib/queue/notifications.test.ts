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

import { dispatchQueuePromotedNotification } from "./notifications";

describe("dispatchQueuePromotedNotification", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    sendTransactionalSms.mockResolvedValue(undefined);
    sendMarketingSms.mockResolvedValue("failed");
  });

  it("sends transactional SMS when marketing opt-out is set (UC-S-11)", async () => {
    vi.mocked(prisma.person.findUnique).mockResolvedValue({
      phoneE164: "+15551234567",
      smsOptIn: false,
    } as never);

    await dispatchQueuePromotedNotification({
      memberId: "member_1",
      productName: "Heirloom tomatoes",
      producerName: "Green Farm",
      readyAt: new Date("2026-07-04T18:00:00.000Z"),
      orderId: "order_queue_1",
    });

    expect(sendTransactionalSms).toHaveBeenCalledOnce();
    expect(sendTransactionalSms).toHaveBeenCalledWith(
      expect.objectContaining({
        to: "+15551234567",
        personId: "member_1",
        templateKey: "queue_promoted",
        body: expect.stringContaining("Heirloom tomatoes"),
      }),
    );
    expect(sendMarketingSms).not.toHaveBeenCalled();
  });

  it("skips SMS when member has no phone", async () => {
    vi.mocked(prisma.person.findUnique).mockResolvedValue({
      phoneE164: null,
      smsOptIn: true,
    } as never);

    await dispatchQueuePromotedNotification({
      memberId: "member_1",
      productName: "Eggs",
      producerName: "Hen House",
      readyAt: null,
      orderId: "order_1",
    });

    expect(sendTransactionalSms).not.toHaveBeenCalled();
  });
});
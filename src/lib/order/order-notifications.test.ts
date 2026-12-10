import { beforeEach, describe, expect, it, vi } from "vitest";

const sendTransactionalSms = vi.fn();

vi.mock("@/lib/sms/send-transactional", () => ({
  sendTransactionalSms: (...args: unknown[]) => sendTransactionalSms(...args),
}));

vi.mock("@/lib/sms/app-base-url", () => ({
  resolveAppBaseUrl: () => "https://example.test",
}));

vi.mock("@/lib/db", () => ({
  prisma: {
    person: { findUnique: vi.fn() },
    order: { findUnique: vi.fn() },
  },
}));

import { prisma } from "@/lib/db";

import { dispatchOrderCreatedNotification } from "./order-notifications";

describe("dispatchOrderCreatedNotification", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    sendTransactionalSms.mockResolvedValue(undefined);
  });

  it("sends producer SMS for a trade channel order", async () => {
    vi.mocked(prisma.person.findUnique).mockResolvedValue({
      phoneE164: "+15551234567",
      smsOptIn: true,
    } as never);
    vi.mocked(prisma.order.findUnique).mockResolvedValue({
      saleChannel: "trade",
      fulfillmentMethod: "pickup",
      member: { displayName: "Alex Rivera" },
      items: [{ quantity: 2 }],
    } as never);

    await dispatchOrderCreatedNotification({
      orderId: "order_trade",
      producerId: "producer_1",
      memberId: "member_1",
      batchId: "batch_1",
    });

    expect(sendTransactionalSms).toHaveBeenCalledWith({
      to: "+15551234567",
      personId: "producer_1",
      templateKey: "order_created",
      body: "New order from Alex (Trade): 2 items, pickup. https://example.test/producer/orders/order_trade",
    });
  });

  it("sends skills trade SMS listing all skills", async () => {
    vi.mocked(prisma.person.findUnique).mockResolvedValue({
      phoneE164: "+15551234567",
      smsOptIn: true,
    } as never);
    vi.mocked(prisma.order.findUnique).mockResolvedValue({
      saleChannel: "trade",
      fulfillmentMethod: "pickup",
      memberNote: "I can milk goats",
      member: { displayName: "Alex Rivera" },
      items: [],
      skillsWanted: [
        { skillWanted: { skill: "Farm labor" } },
        { skillWanted: { skill: "Web design" } },
      ],
    } as never);

    await dispatchOrderCreatedNotification({
      orderId: "order_skills",
      producerId: "producer_1",
      memberId: "member_1",
      batchId: null,
    });

    expect(sendTransactionalSms).toHaveBeenCalledWith({
      to: "+15551234567",
      personId: "producer_1",
      templateKey: "trade_offer",
      body: "New trade offer from Alex for Farm labor, Web design: 'I can milk goats'. https://example.test/producer/orders/order_skills",
    });
  });

  it("skips SMS when producer has no phone", async () => {
    vi.mocked(prisma.person.findUnique).mockResolvedValue({
      phoneE164: null,
    } as never);

    await dispatchOrderCreatedNotification({
      orderId: "order_1",
      producerId: "producer_1",
      memberId: "member_1",
      batchId: "batch_1",
    });

    expect(sendTransactionalSms).not.toHaveBeenCalled();
    expect(prisma.order.findUnique).not.toHaveBeenCalled();
  });

  it("sends transactional SMS when marketing opt-out is set", async () => {
    vi.mocked(prisma.person.findUnique).mockResolvedValue({
      phoneE164: "+15551234567",
    } as never);
    vi.mocked(prisma.order.findUnique).mockResolvedValue({
      saleChannel: "buy_now",
      fulfillmentMethod: "pickup",
      member: { displayName: "Alex Rivera" },
      items: [{ quantity: 1 }],
      skillsWanted: [],
    } as never);

    await dispatchOrderCreatedNotification({
      orderId: "order_1",
      producerId: "producer_1",
      memberId: "member_1",
      batchId: "batch_1",
    });

    expect(sendTransactionalSms).toHaveBeenCalledOnce();
  });
});
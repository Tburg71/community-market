import { beforeEach, describe, expect, it, vi } from "vitest";

const sendTransactionalSms = vi.fn();
const reportServerMessage = vi.fn();

vi.mock("@/lib/sms/send-transactional", () => ({
  sendTransactionalSms: (...args: unknown[]) => sendTransactionalSms(...args),
}));

vi.mock("@/lib/observability/report-server-error", () => ({
  reportServerMessage: (...args: unknown[]) => reportServerMessage(...args),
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

import {
  dispatchOrderCancelledNotification,
  dispatchOrderCreatedNotification,
  dispatchOrderUpdatedNotification,
} from "./order-notifications";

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

describe("dispatchOrderUpdatedNotification", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    sendTransactionalSms.mockResolvedValue(undefined);
    reportServerMessage.mockReset();
  });

  it("sends producer SMS when quantity changes", async () => {
    vi.mocked(prisma.person.findUnique).mockResolvedValue({
      phoneE164: "+15551234567",
      smsOptIn: true,
    } as never);
    vi.mocked(prisma.order.findUnique).mockResolvedValue({
      member: { displayName: "Alex Rivera" },
      skillsWanted: [],
    } as never);

    await dispatchOrderUpdatedNotification({
      orderId: "order_1",
      producerId: "producer_1",
      memberId: "member_1",
      batchId: "batch_1",
      changes: { quantity: true, pickupDate: false, pickupLocation: false },
    });

    expect(sendTransactionalSms).toHaveBeenCalledWith({
      to: "+15551234567",
      personId: "producer_1",
      templateKey: "order_updated",
      body: "Order update from Alex: quantity. https://example.test/producer/orders/order_1",
    });
  });

  it("skips SMS when only note would have changed", async () => {
    await dispatchOrderUpdatedNotification({
      orderId: "order_1",
      producerId: "producer_1",
      memberId: "member_1",
      batchId: "batch_1",
      changes: { quantity: false, pickupDate: false, pickupLocation: false },
    });
    expect(sendTransactionalSms).not.toHaveBeenCalled();
  });

  it("reports when producer has no phone", async () => {
    vi.mocked(prisma.person.findUnique).mockResolvedValue({
      phoneE164: null,
    } as never);

    await dispatchOrderUpdatedNotification({
      orderId: "order_1",
      producerId: "producer_1",
      memberId: "member_1",
      batchId: "batch_1",
      changes: { quantity: true, pickupDate: false, pickupLocation: false },
    });

    expect(sendTransactionalSms).not.toHaveBeenCalled();
    expect(reportServerMessage).toHaveBeenCalledWith(
      "order_updated_sms_skipped_no_producer_phone",
      "warning",
      {
        subsystem: "sms",
        templateKey: "order_updated",
        orderId: "order_1",
        producerId: "producer_1",
      },
    );
  });
});

describe("dispatchOrderCancelledNotification", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    sendTransactionalSms.mockResolvedValue(undefined);
  });

  it("notifies producer when member cancels", async () => {
    vi.mocked(prisma.person.findUnique).mockResolvedValue({
      phoneE164: "+15559876543",
    } as never);
    vi.mocked(prisma.order.findUnique).mockResolvedValue({
      batch: { product: { name: "Farm eggs" } },
      items: [],
      skillsWanted: [],
      producer: { displayName: "Hill Farm" },
      member: { displayName: "Alex Rivera" },
    } as never);

    await dispatchOrderCancelledNotification({
      orderId: "order_1",
      producerId: "producer_1",
      memberId: "member_1",
      batchId: "batch_1",
      cancelledBy: "member",
    });

    expect(sendTransactionalSms).toHaveBeenCalledWith({
      to: "+15559876543",
      personId: "producer_1",
      templateKey: "order_cancelled",
      body: "Alex cancelled their order for Farm eggs. https://example.test/producer/orders/order_1",
    });
  });

  it("notifies member when producer cancels with reason", async () => {
    vi.mocked(prisma.person.findUnique).mockResolvedValue({
      phoneE164: "+15551112222",
    } as never);
    vi.mocked(prisma.order.findUnique).mockResolvedValue({
      batch: { product: { name: "Goat share" } },
      items: [],
      skillsWanted: [],
      producer: { displayName: "Hill Farm LLC" },
      member: { displayName: "Sam Lee" },
    } as never);

    await dispatchOrderCancelledNotification({
      orderId: "order_2",
      producerId: "producer_1",
      memberId: "member_2",
      batchId: "batch_1",
      cancelledBy: "producer",
      cancelReason: "Out of stock this week",
    });

    expect(sendTransactionalSms).toHaveBeenCalledWith({
      to: "+15551112222",
      personId: "member_2",
      templateKey: "order_cancelled",
      body: "Your order for Goat share from Hill was cancelled. Reason: Out of stock this week. https://example.test/order/order_2",
    });
  });

  it("sends transactional SMS when recipient has marketing opt-out", async () => {
    vi.mocked(prisma.person.findUnique).mockResolvedValue({
      phoneE164: "+15551112222",
      smsOptIn: false,
    } as never);
    vi.mocked(prisma.order.findUnique).mockResolvedValue({
      batch: null,
      items: [{ product: { name: "Honey" } }],
      skillsWanted: [],
      producer: { displayName: "Bee Co" },
      member: { displayName: "Sam" },
    } as never);

    await dispatchOrderCancelledNotification({
      orderId: "order_3",
      producerId: "producer_1",
      memberId: "member_2",
      batchId: null,
      cancelledBy: "producer",
    });

    expect(sendTransactionalSms).toHaveBeenCalledOnce();
  });

  it("skips SMS when recipient has no phone", async () => {
    vi.mocked(prisma.person.findUnique).mockResolvedValue({
      phoneE164: null,
    } as never);

    await dispatchOrderCancelledNotification({
      orderId: "order_1",
      producerId: "producer_1",
      memberId: "member_1",
      batchId: null,
      cancelledBy: "member",
    });

    expect(sendTransactionalSms).not.toHaveBeenCalled();
    expect(prisma.order.findUnique).not.toHaveBeenCalled();
  });
});
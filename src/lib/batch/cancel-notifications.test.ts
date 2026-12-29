import { beforeEach, describe, expect, it, vi } from "vitest";

const sendTransactionalSms = vi.fn();
const notifyBidCancelledToMembers = vi.fn();

vi.mock("@/lib/sms/send-transactional", () => ({
  sendTransactionalSms: (...args: unknown[]) => sendTransactionalSms(...args),
}));

vi.mock("@/lib/sms/person-phone", () => ({
  loadTransactionalSmsTarget: vi.fn(),
}));

vi.mock("@/lib/sms/app-base-url", () => ({
  resolveAppBaseUrl: () => "https://example.test",
}));

vi.mock("@/lib/auction/bid-cancel-sms", () => ({
  notifyBidCancelledToMembers: (...args: unknown[]) =>
    notifyBidCancelledToMembers(...args),
}));

vi.mock("@/lib/db", () => ({
  prisma: {
    batch: { findUnique: vi.fn() },
    order: { findMany: vi.fn() },
    queueEntry: { findMany: vi.fn() },
  },
}));

import { prisma } from "@/lib/db";
import { loadTransactionalSmsTarget } from "@/lib/sms/person-phone";

import { dispatchBatchCancelNotifications } from "./cancel-notifications";

describe("dispatchBatchCancelNotifications", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    sendTransactionalSms.mockResolvedValue(undefined);
    notifyBidCancelledToMembers.mockResolvedValue(1);
    vi.mocked(prisma.batch.findUnique).mockResolvedValue({
      effectivePickupWindow: { start_ts: "2026-06-15T14:00:00.000Z" },
      product: { name: "Eggs", producerId: "producer_1" },
    } as never);
  });

  it("sends batch-cancel SMS to members with cancellable orders", async () => {
    vi.mocked(prisma.order.findMany)
      .mockResolvedValueOnce([
        { id: "ord_1", memberId: "mem_order" },
      ] as never)
      .mockResolvedValueOnce([{ memberId: "mem_order" }] as never);
    vi.mocked(prisma.queueEntry.findMany).mockResolvedValue([]);
    vi.mocked(loadTransactionalSmsTarget).mockResolvedValue({
      phone: "+15551230001",
      personId: "person_1",
    });

    const result = await dispatchBatchCancelNotifications("batch_1", "prod_1", {
      ordersCancelled: 1,
      queueEntriesCancelled: 0,
      auctionsCancelled: 0,
      bidsLost: 0,
      memberIds: ["mem_order"],
      bidRecipients: [],
    });

    expect(result.ordersCancelled).toBe(1);
    expect(sendTransactionalSms).toHaveBeenCalledTimes(1);
    expect(sendTransactionalSms).toHaveBeenCalledWith(
      expect.objectContaining({
        to: "+15551230001",
        templateKey: "batch_cancelled",
        body: expect.stringContaining("Eggs"),
      }),
    );
  });

  it("notifies bidders when auctions were cancelled on the batch", async () => {
    vi.mocked(prisma.order.findMany).mockResolvedValue([]);
    vi.mocked(prisma.queueEntry.findMany).mockResolvedValue([]);

    await dispatchBatchCancelNotifications("batch_1", "prod_1", {
      ordersCancelled: 0,
      queueEntriesCancelled: 0,
      auctionsCancelled: 1,
      bidsLost: 2,
      memberIds: ["mem_bid"],
      bidRecipients: [{ memberId: "mem_bid", bidId: "bid_1" }],
    });

    expect(notifyBidCancelledToMembers).toHaveBeenCalledWith({
      batchId: "batch_1",
      productName: "Eggs",
      recipients: [{ memberId: "mem_bid", bidId: "bid_1" }],
    });
    expect(sendTransactionalSms).not.toHaveBeenCalled();
  });

  it("includes queue members when queue entries were cancelled", async () => {
    vi.mocked(prisma.order.findMany)
      .mockResolvedValueOnce([])
      .mockResolvedValueOnce([]);
    vi.mocked(prisma.queueEntry.findMany).mockResolvedValue([
      { memberId: "mem_queue" },
    ] as never);
    vi.mocked(loadTransactionalSmsTarget).mockResolvedValue({
      phone: "+15551230002",
      personId: "person_2",
    });

    await dispatchBatchCancelNotifications("batch_1", "prod_1", {
      ordersCancelled: 0,
      queueEntriesCancelled: 1,
      auctionsCancelled: 0,
      bidsLost: 0,
      memberIds: ["mem_queue"],
      bidRecipients: [],
    });

    expect(sendTransactionalSms).toHaveBeenCalledTimes(1);
    expect(sendTransactionalSms.mock.calls[0]?.[0]).toMatchObject({
      to: "+15551230002",
      body: expect.stringContaining("/p/prod_1"),
    });
  });
});
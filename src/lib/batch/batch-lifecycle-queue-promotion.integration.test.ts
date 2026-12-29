import { beforeEach, describe, expect, it, vi } from "vitest";

const dispatchQueuePromotedNotification = vi.fn();
const dispatchBatchOpenNotifications = vi.fn();

vi.mock("@/lib/queue/notifications", () => ({
  dispatchQueuePromotedNotification: (...args: unknown[]) =>
    dispatchQueuePromotedNotification(...args),
  dispatchQueueJoinedNotification: vi.fn(),
  dispatchQueueExpiredNotification: vi.fn(),
}));

vi.mock("./open-notifications", () => ({
  dispatchBatchOpenNotifications: (...args: unknown[]) =>
    dispatchBatchOpenNotifications(...args),
}));

vi.mock("@/lib/order/order-auto-confirm", () => ({
  runOrderAutoConfirmJob: vi.fn().mockResolvedValue({ confirmed: 0, skipped: 0 }),
}));

vi.mock("@/lib/auction/close-job", () => ({
  runAuctionCloseJob: vi.fn().mockResolvedValue({
    closed: 0,
    skipped: 0,
    withProvisionalWinner: 0,
    releasedStock: 0,
  }),
}));

const lockBatchRowForUpdate = vi.fn();
const lockCapacityPoolForUpdate = vi.fn();
const reserveBatchStock = vi.fn();

vi.mock("@/lib/batch/capacity-pool", () => ({
  lockCapacityPoolForUpdate: (...args: unknown[]) =>
    lockCapacityPoolForUpdate(...args),
}));

vi.mock("@/lib/batch/stock-reservation", async (importOriginal) => {
  const actual =
    await importOriginal<typeof import("@/lib/batch/stock-reservation")>();
  return {
    ...actual,
    lockBatchRowForUpdate: (...args: unknown[]) =>
      lockBatchRowForUpdate(...args),
    reserveBatchStock: (...args: unknown[]) => reserveBatchStock(...args),
  };
});

vi.mock("@/lib/db", () => ({
  prisma: {
    batch: {
      findMany: vi.fn(),
      updateMany: vi.fn(),
      findUnique: vi.fn(),
    },
    queueEntry: { findMany: vi.fn() },
    $transaction: vi.fn(),
  },
}));

import { prisma } from "@/lib/db";

import { runBatchLifecycleJobs } from "./lifecycle";

const NOW = new Date("2026-11-20T12:00:00.000Z");
const BATCH_TO_OPEN_ID = "batch_open_1";
const BATCH_TO_CLOSE_ID = "batch_close_1";

function makeOpenBatchRow() {
  return {
    id: BATCH_TO_OPEN_ID,
    status: "open",
    paused: false,
    mode: "batch",
    productionQuantity: 10,
    productId: "prod_1",
    readyAt: NOW,
    effectivePickupWindow: null,
    pickupLocation: { state: "IL" },
    product: {
      id: "prod_1",
      name: "Eggs",
      channels: [
        {
          channel: "buy_now",
          enabled: true,
          config: { price_cents: 500 },
        },
      ],
      producer: { id: "producer_1", displayName: "Farm Co" },
    },
  };
}

describe("batch lifecycle ↔ queue promotion (UC-S-01, UC-S-05)", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    lockCapacityPoolForUpdate.mockResolvedValue(null);
    dispatchBatchOpenNotifications.mockResolvedValue({
      keywordAlertsDispatched: 0,
      productSubscriptionsDispatched: 0,
    });
    dispatchQueuePromotedNotification.mockResolvedValue(undefined);

    vi.mocked(prisma.batch.findMany).mockImplementation(async (args) => {
      const where = (args as { where?: { status?: string } })?.where;
      if (where?.status === "scheduled") {
        return [
          {
            id: BATCH_TO_OPEN_ID,
            productId: "prod_1",
            product: { name: "Eggs" },
          },
        ] as never;
      }
      if (where?.status === "open") {
        return [{ id: BATCH_TO_CLOSE_ID }] as never;
      }
      return [] as never;
    });

    vi.mocked(prisma.batch.updateMany).mockResolvedValue({ count: 1 });
    vi.mocked(prisma.batch.findUnique).mockResolvedValue(
      makeOpenBatchRow() as never,
    );
    vi.mocked(prisma.queueEntry.findMany).mockResolvedValue([
      {
        id: "q1",
        memberId: "member_1",
        quantity: 2,
        position: 1,
        targetDate: null,
      },
    ] as never);

    lockBatchRowForUpdate.mockResolvedValue({
      id: BATCH_TO_OPEN_ID,
      creation_event_id: "evt_promo",
      mode: "batch",
      status: "open",
      available_quantity: 5,
      production_quantity: 10,
      paused: false,
      close_ts: new Date("2026-11-22T00:00:00.000Z"),
      open_ts: new Date("2026-11-19T00:00:00.000Z"),
    });
    reserveBatchStock.mockResolvedValue(undefined);

    const txQueueFindFirst = vi.fn().mockResolvedValue({ id: "q1" });
    const txOrderCreate = vi.fn().mockResolvedValue({ id: "order_promoted_1" });
    const txOrderItemCreate = vi.fn().mockResolvedValue({});
    const txQueueUpdate = vi.fn().mockResolvedValue({});

    vi.mocked(prisma.$transaction).mockImplementation(async (fn) =>
      fn({
        queueEntry: {
          findFirst: txQueueFindFirst,
          update: txQueueUpdate,
        },
        order: { create: txOrderCreate },
        orderItem: { create: txOrderItemCreate },
        $queryRaw: vi.fn(),
      } as never),
    );
  });

  it("wires batch open (UC-S-01) to queue promotion (UC-S-05) and promotion SMS; close (UC-S-02) does not promote", async () => {
    const result = await runBatchLifecycleJobs({ now: NOW });

    expect(result.opened).toBe(1);
    expect(result.closed).toBe(1);
    expect(result.queuePromotions).toBe(1);

    expect(dispatchBatchOpenNotifications).toHaveBeenCalledWith(
      BATCH_TO_OPEN_ID,
      "prod_1",
      "Eggs",
    );
    expect(dispatchQueuePromotedNotification).toHaveBeenCalledTimes(1);
    expect(dispatchQueuePromotedNotification).toHaveBeenCalledWith({
      memberId: "member_1",
      productName: "Eggs",
      producerName: "Farm Co",
      readyAt: NOW,
      orderId: "order_promoted_1",
    });

    const closeUpdate = vi
      .mocked(prisma.batch.updateMany)
      .mock.calls.find(
        (call) =>
          (call[0] as { where?: { id?: string } }).where?.id ===
          BATCH_TO_CLOSE_ID,
      );
    expect(closeUpdate).toBeDefined();
    expect(
      (closeUpdate?.[0] as { data?: { status?: string } }).data?.status,
    ).toBe("closed");
  });
});
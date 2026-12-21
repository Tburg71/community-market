import { beforeEach, describe, expect, it, vi } from "vitest";

const dispatchQueuePromotedNotification = vi.fn();

vi.mock("@/lib/queue/notifications", () => ({
  dispatchQueuePromotedNotification: (...args: unknown[]) =>
    dispatchQueuePromotedNotification(...args),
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
    batch: { findUnique: vi.fn() },
    queueEntry: { findMany: vi.fn() },
    $transaction: vi.fn(),
  },
}));

import { BatchStockError } from "@/lib/batch/stock-reservation";
import { prisma } from "@/lib/db";

import { promoteQueueEntriesForBatch } from "./promotion";

const NOW = new Date("2026-11-20T12:00:00.000Z");

function makeOpenBatch() {
  return {
    id: "batch_1",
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

describe("promoteQueueEntriesForBatch", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    lockCapacityPoolForUpdate.mockResolvedValue(null);
    dispatchQueuePromotedNotification.mockResolvedValue(undefined);
    vi.mocked(prisma.batch.findUnique).mockResolvedValue(makeOpenBatch() as never);
    vi.mocked(prisma.queueEntry.findMany).mockResolvedValue([
      {
        id: "q1",
        memberId: "m1",
        quantity: 1,
        position: 1,
        targetDate: null,
      },
      {
        id: "q2",
        memberId: "m2",
        quantity: 3,
        position: 2,
        targetDate: null,
      },
    ] as never);
  });

  it("skips entries when remaining stock is insufficient (UC-SC-46)", async () => {
    let available = 1;

    lockBatchRowForUpdate.mockImplementation(async () => ({
      id: "batch_1",
      creation_event_id: "evt_1",
      mode: "batch",
      status: "open",
      available_quantity: available,
      production_quantity: 10,
      paused: false,
      close_ts: new Date("2026-11-22T00:00:00.000Z"),
      open_ts: new Date("2026-11-19T00:00:00.000Z"),
    }));

    reserveBatchStock.mockImplementation(async (_tx, input: { quantity: number }) => {
      if (input.quantity > available) {
        throw new BatchStockError("insufficient", 409);
      }
      available -= input.quantity;
    });

    const txQueueFindFirst = vi
      .fn()
      .mockResolvedValueOnce({ id: "q1" })
      .mockResolvedValueOnce({ id: "q2" });
    const txOrderCreate = vi
      .fn()
      .mockResolvedValueOnce({ id: "order_1" })
      .mockResolvedValueOnce({ id: "order_2" });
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

    const result = await promoteQueueEntriesForBatch("batch_1", { now: NOW });

    expect(result).toEqual({ promoted: 1, skipped: 1 });
    expect(txOrderCreate).toHaveBeenCalledTimes(1);
    expect(dispatchQueuePromotedNotification).toHaveBeenCalledTimes(1);
  });
});
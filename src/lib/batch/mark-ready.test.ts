import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/db", () => ({
  prisma: {
    batch: {
      findFirst: vi.fn(),
      updateMany: vi.fn(),
      findUniqueOrThrow: vi.fn(),
    },
    order: {
      updateMany: vi.fn(),
    },
    $transaction: vi.fn(),
  },
}));

vi.mock("./open-notifications", () => ({
  dispatchBatchReadyNotifications: vi.fn().mockResolvedValue({ ordersNotified: 2 }),
}));

import { prisma } from "@/lib/db";

import { markProducerBatchReady } from "./mark-ready";
import { dispatchBatchReadyNotifications } from "./open-notifications";

const baseBatch = {
  id: "batch_1",
  productId: "prod_1",
  creationEventId: "evt",
  pickupLocationId: "loc",
  mode: "batch" as const,
  productionQuantity: 3,
  availableQuantity: 2,
  openAt: new Date(),
  closeAt: new Date(),
  readyAt: new Date(),
  effectivePickupWindow: {},
  pickupWindowOverride: null,
  paused: false,
  notes: null,
  status: "closed" as const,
  createdAt: new Date(),
  readyActualAt: null,
  pickedUpAt: null,
  product: { id: "prod_1", name: "Eggs" },
  pickupLocation: {
    id: "loc",
    label: "Farm",
    city: "Springfield",
    postalCode: "62701",
    state: "IL",
  },
};

describe("markProducerBatchReady", () => {
  beforeEach(() => {
    vi.mocked(prisma.batch.findFirst).mockReset();
    vi.mocked(prisma.$transaction).mockReset();
    vi.mocked(dispatchBatchReadyNotifications).mockClear();
  });

  it("transitions closed → ready and updates orders", async () => {
    vi.mocked(prisma.batch.findFirst).mockResolvedValue(baseBatch as never);

    vi.mocked(prisma.$transaction).mockImplementation(async (fn) => {
      const tx = {
        batch: {
          updateMany: vi.fn().mockResolvedValue({ count: 1 }),
          findUniqueOrThrow: vi
            .fn()
            .mockResolvedValue({
              ...baseBatch,
              status: "ready",
              readyActualAt: new Date("2026-06-20T12:00:00.000Z"),
            }),
        },
        order: {
          updateMany: vi.fn().mockResolvedValue({ count: 1 }),
        },
      };
      return fn(tx as never);
    });

    const result = await markProducerBatchReady(
      "producer_1",
      "batch_1",
      new Date("2026-06-20T12:00:00.000Z"),
    );

    expect(result.alreadyReady).toBe(false);
    expect(result.ordersUpdated).toBe(1);
    expect(dispatchBatchReadyNotifications).toHaveBeenCalledWith("batch_1");
  });

  it("no-ops when already ready (UC-P-09 A1)", async () => {
    vi.mocked(prisma.batch.findFirst).mockResolvedValue({
      ...baseBatch,
      status: "ready",
      readyActualAt: new Date(),
    } as never);

    const result = await markProducerBatchReady("producer_1", "batch_1");
    expect(result.alreadyReady).toBe(true);
    expect(prisma.$transaction).not.toHaveBeenCalled();
    expect(dispatchBatchReadyNotifications).not.toHaveBeenCalled();
  });
});
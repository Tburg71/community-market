import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("./notifications", () => ({
  dispatchBidCancelledNotification: vi.fn(),
}));

const batchCloseAt = new Date(Date.now() + 7 * 86_400_000);
const endsAtOk = new Date(batchCloseAt.getTime() - 48 * 3_600_000).toISOString();
const endsAtBad = new Date(batchCloseAt.getTime() - 12 * 3_600_000).toISOString();

vi.mock("@/lib/db", () => ({
  prisma: {
    systemConfig: {
      findUnique: vi.fn().mockResolvedValue({
        auctionMinConfirmWindowHours: 1,
        auctionConfirmWindowHoursDefault: 24,
      }),
    },
    batch: {
      findFirst: vi.fn(),
    },
    auction: {
      findFirst: vi.fn(),
      create: vi.fn(),
    },
    $transaction: vi.fn(),
  },
}));

import { prisma } from "@/lib/db";

import { createProducerAuction } from "./service";
import {
  BID_EXISTING_OPEN_MESSAGE,
  BID_MADE_TO_ORDER_MESSAGE,
  BID_QUANTITY_STOCK_MESSAGE,
} from "./types";

const baseBatch = {
  id: "batch_1",
  mode: "batch" as const,
  closeAt: batchCloseAt,
  product: {
    id: "prod_1",
    name: "Milk",
    channels: [{ channel: "auction", enabled: true }],
  },
  pickupLocation: { state: "IL" },
};

describe("createProducerAuction validation", () => {
  beforeEach(() => {
    vi.mocked(prisma.batch.findFirst).mockResolvedValue(baseBatch);
    vi.mocked(prisma.auction.findFirst).mockResolvedValue(null);
    vi.mocked(prisma.$transaction).mockImplementation(async (fn) => {
      const tx = {
        auction: {
          findFirst: vi.fn().mockResolvedValue(null),
          create: vi.fn().mockResolvedValue({
            id: "auction_1",
            batchId: "batch_1",
            quantity: 3,
            reserveCents: 2000,
            startsAt: new Date(),
            endsAt: new Date(endsAtOk),
            confirmWindowHours: 24,
            status: "open",
            closedAt: null,
          }),
        },
        batch: {
          findUnique: vi.fn().mockResolvedValue({
            mode: "batch",
            availableQuantity: 3,
          }),
          update: vi.fn(),
        },
        $queryRaw: vi.fn().mockResolvedValue([
          {
            id: "batch_1",
            mode: "batch",
            status: "open",
            available_quantity: 3,
            production_quantity: 3,
            paused: false,
            close_ts: batchCloseAt,
            open_ts: new Date(),
          },
        ]),
      };
      return fn(tx as never);
    });
  });

  it("rejects made_to_order batch (UC-SC-29)", async () => {
    vi.mocked(prisma.batch.findFirst).mockResolvedValue({
      ...baseBatch,
      mode: "made_to_order",
    });

    await expect(
      createProducerAuction("producer_1", {
        batchId: "batch_1",
        quantity: 1,
        endsAt: endsAtOk,
      }),
    ).rejects.toMatchObject({ message: BID_MADE_TO_ORDER_MESSAGE, status: 422 });
  });

  it("rejects quantity above available (UC-SC-31)", async () => {
    await expect(
      createProducerAuction("producer_1", {
        batchId: "batch_1",
        quantity: 5,
        endsAt: endsAtOk,
      }),
    ).rejects.toMatchObject({
      message: BID_QUANTITY_STOCK_MESSAGE(3),
      status: 422,
    });
  });

  it("rejects timing past batch close window (UC-SC-28)", async () => {
    await expect(
      createProducerAuction("producer_1", {
        batchId: "batch_1",
        quantity: 1,
        endsAt: endsAtBad,
        confirmWindowHours: 24,
      }),
    ).rejects.toMatchObject({
      message: "The bid must end at least 24 hours before the batch closes.",
      status: 422,
    });
  });

  it("rejects duplicate open bid (UC-SC-30)", async () => {
    vi.mocked(prisma.$transaction).mockImplementation(async (fn) => {
      const tx = {
        auction: {
          findFirst: vi.fn().mockResolvedValue({ id: "existing" }),
        },
      };
      return fn(tx as never);
    });

    await expect(
      createProducerAuction("producer_1", {
        batchId: "batch_1",
        quantity: 1,
        endsAt: endsAtOk,
      }),
    ).rejects.toMatchObject({ message: BID_EXISTING_OPEN_MESSAGE, status: 409 });
  });
});
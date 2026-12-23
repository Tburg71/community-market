import { beforeEach, describe, expect, it, vi } from "vitest";

import { BATCH_ORDERING_CLOSED_MESSAGE } from "@/lib/batch/order-acceptance";
import { BATCH_SOLD_OUT_MESSAGE } from "@/lib/batch/types";

import { OrderServiceError } from "./order-errors";
import {
  ORDER_ACTIVE_BID_MESSAGE,
  ORDER_DELIVERY_ZIP_MESSAGE,
  ORDER_DUPLICATE_BATCH_MESSAGE,
  ORDER_TRADE_NOTE_MESSAGE,
} from "./types";

const reserveBatchStock = vi.fn();
const batchHasActiveBids = vi.fn();

const resolveEffectiveBatchAvailableQuantity = vi.fn();

vi.mock("@/lib/batch/capacity-pool", () => ({
  resolveEffectiveBatchAvailableQuantity: (
    ...args: unknown[]
  ) => resolveEffectiveBatchAvailableQuantity(...args),
}));

vi.mock("@/lib/batch/stock-reservation", () => ({
  BatchStockError: class BatchStockError extends Error {
    status = 409;
  },
  reserveBatchStock: (...args: unknown[]) => reserveBatchStock(...args),
}));

vi.mock("./active-bids", () => ({
  batchHasActiveBids: (...args: unknown[]) => batchHasActiveBids(...args),
}));

vi.mock("./order-notifications", () => ({
  dispatchOrderCreatedNotification: vi.fn().mockResolvedValue(undefined),
}));

vi.mock("@/lib/batch/cancel-cascade", () => ({
  cancelOpenAuctionsOnBatch: vi.fn().mockResolvedValue({
    auctionsCancelled: 0,
    bidsLost: 0,
    bidRecipients: [],
  }),
}));

vi.mock("@/lib/auction/bid-closed-by-purchase-sms", () => ({
  dispatchBidClosedByPurchaseNotification: vi.fn(),
}));

const txCreate = vi.fn();
const txItemCreate = vi.fn();
const transaction = vi.fn(async (fn: (tx: unknown) => Promise<unknown>) =>
  fn({
    order: { create: txCreate },
    orderItem: { create: txItemCreate },
  }),
);

vi.mock("@/lib/db", () => ({
  prisma: {
    person: { findUnique: vi.fn() },
    batch: { findUnique: vi.fn() },
    order: { findFirst: vi.fn() },
    $transaction: (...args: unknown[]) => transaction(...args),
  },
}));

import { prisma } from "@/lib/db";
import { dispatchOrderCreatedNotification } from "./order-notifications";
import { createBuyNowOrder } from "./order-create";

const now = new Date("2026-12-10T12:00:00.000Z");
const closeFuture = new Date("2026-12-20T12:00:00.000Z");

function mockBatch(overrides: Record<string, unknown> = {}) {
  return {
    id: "batch_1",
    creationEventId: "evt_1",
    productId: "prod_1",
    status: "open",
    paused: false,
    closeAt: closeFuture,
    mode: "batch",
    availableQuantity: 5,
    effectivePickupWindow: {
      start_ts: "2026-12-12T14:00:00.000Z",
      end_ts: "2026-12-12T17:00:00.000Z",
    },
    pickupWindowOverride: null,
    product: {
      id: "prod_1",
      deliveryAvailable: true,
      deliveryRadiusZipsOverride: null,
      deliveryFeeCentsOverride: 500,
      producer: {
        id: "producer_1",
        producerDeliveryConfig: {
          deliveryAvailableDefault: true,
          deliveryRadiusZips: ["62704"],
          deliveryFeeCents: 300,
        },
      },
      channels: [
        { channel: "buy_now", enabled: true, config: { price_cents: 800 } },
        { channel: "trade", enabled: true, config: {} },
      ],
    },
    pickupLocation: {
      label: "Farm stand",
      streetAddress: "100 Main St",
      city: "Springfield",
      state: "IL",
      postalCode: "62704",
    },
    ...overrides,
  };
}

describe("createBuyNowOrder", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(prisma.person.findUnique).mockResolvedValue({
      id: "member_1",
      postalCode: "62704",
    } as never);
    vi.mocked(prisma.batch.findUnique).mockResolvedValue(mockBatch() as never);
    vi.mocked(prisma.order.findFirst).mockResolvedValue(null);
    batchHasActiveBids.mockResolvedValue(false);
    resolveEffectiveBatchAvailableQuantity.mockResolvedValue(5);
    reserveBatchStock.mockResolvedValue(undefined);
    txCreate.mockResolvedValue({
      id: "order_1",
      status: "ordered",
      saleChannel: "buy_now",
      fulfillmentMethod: "pickup",
      paymentPreference: "cash",
      memberNote: null,
      deliveryFeeCents: null,
      requestedAt: now,
    });
    txItemCreate.mockResolvedValue({
      productId: "prod_1",
      quantity: 1,
      unitPriceCents: 800,
    });
  });

  it("creates pickup order with cash payment", async () => {
    const result = await createBuyNowOrder("member_1", {
      batchId: "batch_1",
      productId: "prod_1",
      quantity: 2,
      fulfillmentMethod: "pickup",
      paymentPreference: "cash",
      memberNote: null,
      saleChannel: "buy_now",
    });

    expect(result.orderId).toBe("order_1");
    expect(reserveBatchStock).toHaveBeenCalled();
    expect(txCreate).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          deliveryFeeCents: null,
          fulfillmentMethod: "pickup",
        }),
      }),
    );
  });

  it("stores max product delivery fee for delivery orders", async () => {
    await createBuyNowOrder("member_1", {
      batchId: "batch_1",
      productId: "prod_1",
      quantity: 1,
      fulfillmentMethod: "delivery",
      paymentPreference: "either",
      memberNote: null,
      saleChannel: "buy_now",
    });

    expect(txCreate).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          deliveryFeeCents: 500,
          fulfillmentMethod: "delivery",
        }),
      }),
    );
  });

  it("rejects delivery when ZIP not eligible", async () => {
    vi.mocked(prisma.person.findUnique).mockResolvedValue({
      id: "member_1",
      postalCode: "99999",
    } as never);

    await expect(
      createBuyNowOrder("member_1", {
        batchId: "batch_1",
        productId: "prod_1",
        quantity: 1,
        fulfillmentMethod: "delivery",
        paymentPreference: "cash",
        memberNote: null,
        saleChannel: "buy_now",
      }),
    ).rejects.toMatchObject({
      message: ORDER_DELIVERY_ZIP_MESSAGE,
      status: 422,
    });
  });

  it("rejects trade payment without note", async () => {
    await expect(
      createBuyNowOrder("member_1", {
        batchId: "batch_1",
        productId: "prod_1",
        quantity: 1,
        fulfillmentMethod: "pickup",
        paymentPreference: "trade",
        memberNote: "",
        saleChannel: "buy_now",
      }),
    ).rejects.toMatchObject({
      message: ORDER_TRADE_NOTE_MESSAGE,
      status: 422,
    });
  });

  it("rejects quantity above pooled stock before reserving (CMC-177)", async () => {
    vi.mocked(prisma.batch.findUnique).mockResolvedValue(
      mockBatch({ availableQuantity: null }) as never,
    );
    resolveEffectiveBatchAvailableQuantity.mockResolvedValue(2);

    await expect(
      createBuyNowOrder("member_1", {
        batchId: "batch_1",
        productId: "prod_1",
        quantity: 3,
        fulfillmentMethod: "pickup",
        paymentPreference: "cash",
        memberNote: null,
        saleChannel: "buy_now",
      }),
    ).rejects.toMatchObject({
      message: "Only 2 available.",
      status: 409,
    });
    expect(resolveEffectiveBatchAvailableQuantity).toHaveBeenCalledWith(
      "evt_1",
      null,
    );
    expect(reserveBatchStock).not.toHaveBeenCalled();
  });

  it("maps closed-batch errors from reserve when close_ts has passed", async () => {
    const { BatchStockError } = await import("@/lib/batch/stock-reservation");
    reserveBatchStock.mockRejectedValue(
      new BatchStockError(BATCH_ORDERING_CLOSED_MESSAGE, 409),
    );

    await expect(
      createBuyNowOrder("member_1", {
        batchId: "batch_1",
        productId: "prod_1",
        quantity: 1,
        fulfillmentMethod: "pickup",
        paymentPreference: "cash",
        memberNote: null,
        saleChannel: "buy_now",
      }),
    ).rejects.toMatchObject({
      message: BATCH_ORDERING_CLOSED_MESSAGE,
      status: 409,
    });
  });

  it("rejects duplicate active order for same batch", async () => {
    vi.mocked(prisma.order.findFirst).mockResolvedValue({ id: "existing" } as never);

    await expect(
      createBuyNowOrder("member_1", {
        batchId: "batch_1",
        productId: "prod_1",
        quantity: 1,
        fulfillmentMethod: "pickup",
        paymentPreference: "cash",
        memberNote: null,
        saleChannel: "buy_now",
      }),
    ).rejects.toMatchObject({
      message: ORDER_DUPLICATE_BATCH_MESSAGE,
      status: 409,
    });
  });

  it("rejects buy-now when batch has active bids (UC-SC-23)", async () => {
    batchHasActiveBids.mockResolvedValue(true);

    await expect(
      createBuyNowOrder("member_1", {
        batchId: "batch_1",
        productId: "prod_1",
        quantity: 1,
        fulfillmentMethod: "pickup",
        paymentPreference: "cash",
        memberNote: null,
        saleChannel: "buy_now",
      }),
    ).rejects.toMatchObject({
      message: ORDER_ACTIVE_BID_MESSAGE,
      status: 409,
    });

    expect(reserveBatchStock).not.toHaveBeenCalled();
  });

  it("rejects product trade when batch has active bids (UC-SC-24)", async () => {
    batchHasActiveBids.mockResolvedValue(true);

    await expect(
      createBuyNowOrder("member_1", {
        batchId: "batch_1",
        productId: "prod_1",
        quantity: 1,
        fulfillmentMethod: "pickup",
        paymentPreference: "trade",
        memberNote: "A dozen eggs weekly",
        saleChannel: "trade",
      }),
    ).rejects.toMatchObject({
      message: ORDER_ACTIVE_BID_MESSAGE,
      status: 409,
    });
  });

  it("creates product trade order when trade channel enabled", async () => {
    batchHasActiveBids.mockResolvedValue(false);
    txCreate.mockResolvedValue({
      id: "order_trade",
      status: "ordered",
      saleChannel: "trade",
      fulfillmentMethod: "pickup",
      paymentPreference: "trade",
      memberNote: "Jam swap",
      deliveryFeeCents: null,
      requestedAt: now,
    });
    txItemCreate.mockResolvedValue({
      productId: "prod_1",
      quantity: 1,
      unitPriceCents: 0,
    });

    const result = await createBuyNowOrder("member_1", {
      batchId: "batch_1",
      productId: "prod_1",
      quantity: 1,
      fulfillmentMethod: "pickup",
      paymentPreference: "trade",
      memberNote: "Jam swap",
      saleChannel: "trade",
    });

    expect(result.orderId).toBe("order_trade");
    expect(txCreate).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          saleChannel: "trade",
          paymentPreference: "trade",
        }),
      }),
    );
    expect(txItemCreate).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ unitPriceCents: 0 }),
      }),
    );
    expect(dispatchOrderCreatedNotification).toHaveBeenCalledWith({
      orderId: "order_trade",
      producerId: "producer_1",
      memberId: "member_1",
      batchId: "batch_1",
    });
  });

  it("allows trade channel order without member note (UC-B-09)", async () => {
    txCreate.mockResolvedValue({
      id: "order_trade",
      status: "ordered",
      saleChannel: "trade",
      fulfillmentMethod: "pickup",
      paymentPreference: "trade",
      memberNote: null,
      deliveryFeeCents: null,
      requestedAt: now,
    });
    txItemCreate.mockResolvedValue({
      productId: "prod_1",
      quantity: 1,
      unitPriceCents: 0,
    });

    await createBuyNowOrder("member_1", {
      batchId: "batch_1",
      productId: "prod_1",
      quantity: 1,
      fulfillmentMethod: "pickup",
      paymentPreference: "trade",
      memberNote: null,
      saleChannel: "trade",
    });

    expect(txCreate).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          memberNote: null,
          saleChannel: "trade",
        }),
      }),
    );
  });

  it("maps sold-out stock errors", async () => {
    const { BatchStockError } = await import("@/lib/batch/stock-reservation");
    reserveBatchStock.mockRejectedValue(
      new BatchStockError(BATCH_SOLD_OUT_MESSAGE, 409),
    );

    await expect(
      createBuyNowOrder("member_1", {
        batchId: "batch_1",
        productId: "prod_1",
        quantity: 1,
        fulfillmentMethod: "pickup",
        paymentPreference: "cash",
        memberNote: null,
        saleChannel: "buy_now",
      }),
    ).rejects.toBeInstanceOf(OrderServiceError);
  });
});
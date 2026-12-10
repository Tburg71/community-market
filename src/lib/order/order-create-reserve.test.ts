import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("./order-notifications", () => ({
  dispatchOrderCreatedNotification: vi.fn().mockResolvedValue(undefined),
}));

vi.mock("./active-bids", () => ({
  batchHasActiveBids: vi.fn().mockResolvedValue(false),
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

type LockedRow = {
  id: string;
  mode: "batch";
  status: "open";
  available_quantity: number;
  production_quantity: number;
  paused: boolean;
  close_ts: string;
  open_ts: Date;
};

function createLockingBatchStore(initial: LockedRow) {
  let row = { ...initial };
  let held = false;
  const waiters: Array<() => void> = [];

  const acquire = async () => {
    while (held) {
      await new Promise<void>((resolve) => waiters.push(resolve));
    }
    held = true;
  };

  const release = () => {
    held = false;
    const next = waiters.shift();
    next?.();
  };

  const orderCreate = vi.fn().mockResolvedValue({
    id: "order_1",
    status: "ordered",
    saleChannel: "buy_now",
    fulfillmentMethod: "pickup",
    paymentPreference: "cash",
    memberNote: null,
    deliveryFeeCents: null,
    requestedAt: new Date(),
  });

  const orderItemCreate = vi.fn().mockResolvedValue({
    productId: "prod_1",
    quantity: 2,
    unitPriceCents: 800,
  });

  const tx = {
    __releaseBatchRowLock: release,
    $queryRaw: vi.fn(async () => {
      await acquire();
      return [{ ...row }];
    }),
    batch: {
      update: vi.fn(
        async ({ data }: { data: { availableQuantity: number } }) => {
          try {
            row = { ...row, available_quantity: data.availableQuantity };
          } finally {
            release();
          }
        },
      ),
    },
    order: { create: orderCreate },
    orderItem: { create: orderItemCreate },
  };

  return { tx: tx as never, getRow: () => row, orderCreate };
}

const closeFutureIso = new Date(Date.now() + 7 * 86_400_000)
  .toISOString()
  .replace("T", " ")
  .replace("Z", "");

vi.mock("@/lib/db", () => ({
  prisma: {
    person: {
      findUnique: vi.fn().mockResolvedValue({
        id: "member_1",
        postalCode: "62704",
      }),
    },
    batch: {
      findUnique: vi.fn().mockResolvedValue({
        id: "batch_1",
        productId: "prod_1",
        status: "open",
        paused: false,
        closeAt: new Date(Date.now() + 7 * 86_400_000),
        mode: "batch",
        availableQuantity: 3,
        effectivePickupWindow: {
          start_ts: "2026-12-12T14:00:00.000Z",
          end_ts: "2026-12-12T17:00:00.000Z",
        },
        pickupWindowOverride: null,
        product: {
          id: "prod_1",
          deliveryAvailable: true,
          deliveryRadiusZipsOverride: null,
          deliveryFeeCentsOverride: null,
          producer: {
            id: "producer_1",
            producerDeliveryConfig: null,
          },
          channels: [
            { channel: "buy_now", enabled: true, config: { price_cents: 800 } },
          ],
        },
        pickupLocation: {
          label: "Farm stand",
          streetAddress: "100 Main St",
          city: "Springfield",
          state: "IL",
          postalCode: "62704",
        },
      }),
    },
    order: { findFirst: vi.fn().mockResolvedValue(null) },
    $transaction: vi.fn(async (fn: (tx: unknown) => Promise<unknown>) => {
      const { tx } = createLockingBatchStore({
        id: "batch_1",
        mode: "batch",
        status: "open",
        available_quantity: 3,
        production_quantity: 3,
        paused: false,
        close_ts: closeFutureIso,
        open_ts: new Date(Date.now() - 86_400_000),
      });
      return fn(tx);
    }),
  },
}));

import { createBuyNowOrder } from "./order-create";

describe("createBuyNowOrder with real reserveBatchStock", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("accepts qty 2 when locked row is open with future close_ts string and 3 available", async () => {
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
  });
});
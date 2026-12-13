import { beforeEach, describe, expect, it, vi } from "vitest";

import {
  BATCH_NOT_OPEN_FOR_ORDERS_MESSAGE,
  BATCH_ORDERING_CLOSED_MESSAGE,
  BATCH_PAUSED_MESSAGE,
} from "./order-acceptance";
import {
  releaseBatchStock,
  reserveBatchStock,
  reserveBatchStockForAuctionOpen,
} from "./stock-reservation";
import { BATCH_SOLD_OUT_MESSAGE } from "./types";

type LockedRow = {
  id: string;
  mode: "batch" | "made_to_order";
  status: "open" | "scheduled" | "closed";
  available_quantity: number | null;
  production_quantity: number | null;
  paused: boolean;
  close_ts: Date | string;
  open_ts: Date | string;
};

/**
 * In-memory mutex approximating SELECT … FOR UPDATE serialization for tests
 * without requiring a live database (UC-SC-96).
 */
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
  };

  return { tx: tx as never, getRow: () => row };
}

describe("reserveBatchStock order window", () => {
  it("rejects open batches past close_ts before checking stock", async () => {
    const closePast = new Date(Date.now() - 60_000);
    const openPast = new Date(Date.now() - 120_000);
    const { tx } = createLockingBatchStore({
      id: "batch_1",
      mode: "batch",
      status: "open",
      available_quantity: 3,
      production_quantity: 3,
      paused: false,
      close_ts: closePast,
      open_ts: openPast,
    });

    await expect(
      reserveBatchStock(tx, { batchId: "batch_1", quantity: 1 }),
    ).rejects.toMatchObject({
      message: BATCH_ORDERING_CLOSED_MESSAGE,
    });
  });

  it("accepts qty 2 when open, close_ts in future (string), available 3", async () => {
    const closeFuture = new Date(Date.now() + 86_400_000);
    const openPast = new Date(Date.now() - 86_400_000);
    const { tx, getRow } = createLockingBatchStore({
      id: "batch_1",
      mode: "batch",
      status: "open",
      available_quantity: 3,
      production_quantity: 3,
      paused: false,
      close_ts: closeFuture.toISOString().replace("T", " ").replace("Z", ""),
      open_ts: openPast,
    });

    await reserveBatchStock(tx, { batchId: "batch_1", quantity: 2 });
    expect(getRow().available_quantity).toBe(1);
  });

  it("returns not-open message when status closed but close_ts still in future", async () => {
    const closeFuture = new Date(Date.now() + 86_400_000);
    const openPast = new Date(Date.now() - 86_400_000);
    const { tx } = createLockingBatchStore({
      id: "batch_1",
      mode: "batch",
      status: "closed",
      available_quantity: 3,
      production_quantity: 3,
      paused: false,
      close_ts: closeFuture,
      open_ts: openPast,
    });

    await expect(
      reserveBatchStock(tx, { batchId: "batch_1", quantity: 1 }),
    ).rejects.toMatchObject({
      message: BATCH_NOT_OPEN_FOR_ORDERS_MESSAGE,
    });
  });
});

describe("reserveBatchStockForAuctionOpen", () => {
  const closeFuture = new Date(Date.now() + 86_400_000);
  const openFuture = new Date(Date.now() + 3_600_000);

  it("reserves stock on a scheduled batch before open_ts", async () => {
    const { tx, getRow } = createLockingBatchStore({
      id: "batch_1",
      mode: "batch",
      status: "scheduled",
      available_quantity: 3,
      production_quantity: 3,
      paused: false,
      close_ts: closeFuture,
      open_ts: openFuture,
    });

    await reserveBatchStockForAuctionOpen(tx, { batchId: "batch_1", quantity: 2 });
    expect(getRow().available_quantity).toBe(1);
  });

  it("rejects scheduled batches that reserveBatchStock would block with not-open-yet", async () => {
    const { tx } = createLockingBatchStore({
      id: "batch_1",
      mode: "batch",
      status: "scheduled",
      available_quantity: 3,
      production_quantity: 3,
      paused: false,
      close_ts: closeFuture,
      open_ts: openFuture,
    });

    await expect(
      reserveBatchStock(tx, { batchId: "batch_1", quantity: 1 }),
    ).rejects.toMatchObject({
      message: expect.stringMatching(/not open/i),
    });
  });

  it("returns paused message when batch is paused", async () => {
    const { tx } = createLockingBatchStore({
      id: "batch_1",
      mode: "batch",
      status: "open",
      available_quantity: 3,
      production_quantity: 3,
      paused: true,
      close_ts: closeFuture,
      open_ts: new Date(Date.now() - 86_400_000),
    });

    await expect(
      reserveBatchStockForAuctionOpen(tx, { batchId: "batch_1", quantity: 1 }),
    ).rejects.toMatchObject({
      message: BATCH_PAUSED_MESSAGE,
    });
  });

  it("returns not-open-for-orders when lifecycle is closed but close_ts is future", async () => {
    const { tx } = createLockingBatchStore({
      id: "batch_1",
      mode: "batch",
      status: "closed",
      available_quantity: 3,
      production_quantity: 3,
      paused: false,
      close_ts: closeFuture,
      open_ts: new Date(Date.now() - 86_400_000),
    });

    await expect(
      reserveBatchStockForAuctionOpen(tx, { batchId: "batch_1", quantity: 1 }),
    ).rejects.toMatchObject({
      message: BATCH_NOT_OPEN_FOR_ORDERS_MESSAGE,
    });
  });
});

describe("UC-SC-118 — idempotent stock release (releaseBatchStock)", () => {
  it("clamps duplicate releases to production cap without error", async () => {
    const closeFuture = new Date(Date.now() + 86_400_000);
    const { tx, getRow } = createLockingBatchStore({
      id: "batch_1",
      mode: "batch",
      status: "open",
      available_quantity: 1,
      production_quantity: 3,
      paused: false,
      close_ts: closeFuture,
      open_ts: new Date(Date.now() - 86_400_000),
    });

    await releaseBatchStock(tx, "batch_1", 1);
    expect(getRow().available_quantity).toBe(2);

    await releaseBatchStock(tx, "batch_1", 1);
    expect(getRow().available_quantity).toBe(3);

    await releaseBatchStock(tx, "batch_1", 1);
    expect(getRow().available_quantity).toBe(3);
  });

  it("parallel duplicate releases settle at cap without throwing", async () => {
    const closeFuture = new Date(Date.now() + 86_400_000);
    const { tx, getRow } = createLockingBatchStore({
      id: "batch_1",
      mode: "batch",
      status: "open",
      available_quantity: 2,
      production_quantity: 3,
      paused: false,
      close_ts: closeFuture,
      open_ts: new Date(Date.now() - 86_400_000),
    });

    await Promise.all([
      releaseBatchStock(tx, "batch_1", 1),
      releaseBatchStock(tx, "batch_1", 1),
    ]);

    expect(getRow().available_quantity).toBe(3);
  });
});

describe("reserveBatchStock concurrency", () => {
  const closeFuture = new Date(Date.now() + 86_400_000);

  beforeEach(() => {
    vi.useRealTimers();
  });

  it("allows only one of two reservations when quantity equals remaining stock", async () => {
    const { tx, getRow } = createLockingBatchStore({
      id: "batch_1",
      mode: "batch",
      status: "open",
      available_quantity: 3,
      production_quantity: 3,
      paused: false,
      close_ts: closeFuture,
      open_ts: new Date(Date.now() - 86_400_000),
    });

    const results = await Promise.allSettled([
      reserveBatchStock(tx, { batchId: "batch_1", quantity: 3 }),
      reserveBatchStock(tx, { batchId: "batch_1", quantity: 3 }),
    ]);

    const fulfilled = results.filter((r) => r.status === "fulfilled");
    const rejected = results.filter((r) => r.status === "rejected");

    expect(fulfilled).toHaveLength(1);
    expect(rejected).toHaveLength(1);
    const failure = rejected[0];
    expect(failure.status).toBe("rejected");
    if (failure.status === "rejected") {
      expect(failure.reason).toMatchObject({ message: BATCH_SOLD_OUT_MESSAGE });
    }
    expect(getRow().available_quantity).toBe(0);
  });
});
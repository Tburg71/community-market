import { vi } from "vitest";

export type StockReservationTestRow = {
  id: string;
  creation_event_id?: string;
  mode: "batch" | "made_to_order";
  status: "open" | "scheduled" | "closed";
  available_quantity: number | null;
  production_quantity: number | null;
  paused: boolean;
  close_ts: Date | string;
  open_ts: Date | string;
};

export type StockReservationTestPool = {
  creation_event_id: string;
  production_quantity: number | null;
  available_quantity: number | null;
};

/**
 * In-memory mutex approximating SELECT … FOR UPDATE for unit tests (UC-SC-96).
 * Batch row lock is held from the batch `FOR UPDATE` query until stock is updated.
 */
export function createStockReservationTestStore(
  initial: StockReservationTestRow,
  initialPool?: StockReservationTestPool,
) {
  let row = {
    creation_event_id: "evt_test",
    ...initial,
  };
  let pool = initialPool ? { ...initialPool } : null;
  let batchLockHeld = false;
  const batchWaiters: Array<() => void> = [];

  const acquireBatchLock = async () => {
    while (batchLockHeld) {
      await new Promise<void>((resolve) => batchWaiters.push(resolve));
    }
    batchLockHeld = true;
  };

  const releaseBatchLock = () => {
    batchLockHeld = false;
    const next = batchWaiters.shift();
    next?.();
  };

  const tx = {
    __releaseBatchRowLock: releaseBatchLock,
    $queryRaw: vi.fn(async (strings: TemplateStringsArray) => {
      const sql = strings.join(" ");
      if (sql.includes("batch_capacity_pool")) {
        return pool ? [{ ...pool }] : [];
      }
      await acquireBatchLock();
      return [{ ...row }];
    }),
    batch: {
      update: vi.fn(
        async ({ data }: { data: { availableQuantity: number } }) => {
          try {
            row = { ...row, available_quantity: data.availableQuantity };
          } finally {
            releaseBatchLock();
          }
        },
      ),
    },
    batchCapacityPool: {
      update: vi.fn(
        async ({ data }: { data: { availableQuantity: number } }) => {
          try {
            if (pool) {
              pool = { ...pool, available_quantity: data.availableQuantity };
            }
          } finally {
            releaseBatchLock();
          }
        },
      ),
    },
  };

  return {
    tx: tx as never,
    getRow: () => row,
    getPool: () => pool,
  };
}
import { beforeEach, describe, expect, it, vi } from "vitest";

import { OrderServiceError } from "./order-errors";
import { ORDER_EDIT_BLOCKED_MESSAGE } from "./order-member-display";

const mocks = vi.hoisted(() => {
  const findFirst = vi.fn();
  const txFindFirst = vi.fn();
  const txBatchFindUnique = vi.fn().mockResolvedValue({
    pickupLocation: {
      label: "Farm B",
      streetAddress: "2 Main",
      city: "Town",
      state: "AL",
      postalCode: "35501",
    },
    effectivePickupWindow: {},
    pickupWindowOverride: null,
  });
  const transaction = vi.fn(async (fn: (tx: unknown) => Promise<unknown>) =>
    fn({
      order: {
        findFirst: txFindFirst,
        update: vi.fn().mockResolvedValue({}),
      },
      orderItem: { update: vi.fn().mockResolvedValue({}) },
      batch: { findUnique: txBatchFindUnique },
    }),
  );
  return {
    findFirst,
    txFindFirst,
    transaction,
    reserveBatchStock: vi.fn(),
    releaseBatchStock: vi.fn(),
    releaseMtoDayCapForOrderBatch: vi.fn(),
    incrementMtoDayCapCommittedUnits: vi.fn(),
    decrementMtoDayCapCommittedUnits: vi.fn(),
    lockAndValidateMtoOfferingInTx: vi.fn(),
    materializeMtoSliceAndReserve: vi.fn(),
    findOrCreateMtoSliceBatch: vi.fn(),
    assertRovingSiblingOfferingInTx: vi.fn(),
    batchHasActiveBids: vi.fn().mockResolvedValue(false),
    dispatchOrderUpdatedNotification: vi.fn().mockResolvedValue(undefined),
    resolveEffectiveBatchAvailableQuantity: vi.fn(),
  };
});

vi.mock("@/lib/db", () => ({
  prisma: {
    order: { findFirst: mocks.findFirst },
    $transaction: (...args: unknown[]) => mocks.transaction(...args),
  },
}));

vi.mock("@/lib/batch/stock-reservation", () => ({
  reserveBatchStock: mocks.reserveBatchStock,
  releaseBatchStock: mocks.releaseBatchStock,
  BatchStockError: class BatchStockError extends Error {
    status = 409;
  },
}));

vi.mock("@/lib/batch/mto-day-cap-reservation", () => ({
  releaseMtoDayCapForOrderBatch: mocks.releaseMtoDayCapForOrderBatch,
  incrementMtoDayCapCommittedUnits: mocks.incrementMtoDayCapCommittedUnits,
  decrementMtoDayCapCommittedUnits: mocks.decrementMtoDayCapCommittedUnits,
}));

vi.mock("@/lib/batch/capacity-pool", () => ({
  resolveEffectiveBatchAvailableQuantity:
    mocks.resolveEffectiveBatchAvailableQuantity,
}));

vi.mock("./mto-order-commit", () => ({
  lockAndValidateMtoOfferingInTx: mocks.lockAndValidateMtoOfferingInTx,
  materializeMtoSliceAndReserve: mocks.materializeMtoSliceAndReserve,
}));

vi.mock("@/lib/batch/mto-slice", () => ({
  findOrCreateMtoSliceBatch: mocks.findOrCreateMtoSliceBatch,
}));

vi.mock("./order-edit-roving", () => ({
  assertRovingSiblingOfferingInTx: mocks.assertRovingSiblingOfferingInTx,
}));

vi.mock("./active-bids", () => ({
  batchHasActiveBids: mocks.batchHasActiveBids,
}));

vi.mock("./order-notifications", () => ({
  dispatchOrderUpdatedNotification: mocks.dispatchOrderUpdatedNotification,
}));

import { patchMemberOrder } from "./order-edit";

const now = new Date("2026-12-20T15:00:00.000Z");
const closeFuture = new Date("2026-12-30T15:00:00.000Z");

const batchModeOrder = {
  id: "order_1",
  status: "ordered" as const,
  producerId: "prod_1",
  memberNote: "Hi",
  batchId: "batch_1",
  skillsWanted: [],
  items: [{ id: "item_1", quantity: 2, productId: "prod_a" }],
  batch: {
    id: "batch_1",
    mode: "batch" as const,
    status: "open",
    closeAt: closeFuture,
    openAt: new Date("2026-12-01T00:00:00.000Z"),
    paused: false,
    creationEventId: "evt_1",
    availableQuantity: 5,
    sourceOfferingBatchId: null,
    effectivePickupWindow: {
      start_ts: "2026-12-25T14:00:00.000Z",
      end_ts: "2026-12-25T17:00:00.000Z",
    },
    pickupLocation: {
      label: "Farm",
      streetAddress: "1 Main",
      city: "Town",
      state: "AL",
      postalCode: "35501",
    },
  },
};

const mtoSliceOrder = {
  ...batchModeOrder,
  batch: {
    ...batchModeOrder.batch,
    id: "slice_1",
    mode: "made_to_order" as const,
    sourceOfferingBatchId: "offering_a",
    effectivePickupWindow: {
      start_ts: "2026-12-23T15:00:00.000Z",
      end_ts: "2026-12-23T18:00:00.000Z",
    },
  },
  batchId: "slice_1",
};

describe("patchMemberOrder", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.findFirst.mockResolvedValue(batchModeOrder);
    mocks.txFindFirst.mockImplementation(
      (args?: { where?: { status?: string; batchId?: string; NOT?: unknown } }) => {
        if (args?.where?.batchId && args.where.NOT) {
          return null;
        }
        if (args?.where?.status === "ordered") {
          return { id: "order_1", status: "ordered" };
        }
        return null;
      },
    );
    mocks.resolveEffectiveBatchAvailableQuantity.mockResolvedValue(5);
    mocks.lockAndValidateMtoOfferingInTx.mockResolvedValue({
      id: "offering_a",
      creationEventId: "evt_1",
      maxUnitsPerPickupDay: 10,
      pickupLocation: { state: "AL" },
    });
    mocks.materializeMtoSliceAndReserve.mockResolvedValue("slice_new");
    mocks.findOrCreateMtoSliceBatch.mockResolvedValue("slice_other_loc");
  });

  it("updates batch quantity and notifies producer", async () => {
    const result = await patchMemberOrder(
      "member_1",
      "order_1",
      { quantity: 4 },
      now,
    );
    expect(result.ref).toBe("order_1");
    expect(mocks.reserveBatchStock).toHaveBeenCalled();
    expect(mocks.dispatchOrderUpdatedNotification).toHaveBeenCalledWith(
      expect.objectContaining({
        changes: expect.objectContaining({ quantity: true }),
      }),
    );
  });

  it("updates note only without producer SMS", async () => {
    await patchMemberOrder(
      "member_1",
      "order_1",
      { memberNote: "Updated note" },
      now,
    );
    expect(mocks.reserveBatchStock).not.toHaveBeenCalled();
    expect(mocks.dispatchOrderUpdatedNotification).not.toHaveBeenCalled();
  });

  it("rejects edit when order is ready", async () => {
    mocks.findFirst.mockResolvedValueOnce({
      ...batchModeOrder,
      status: "ready",
    });
    await expect(
      patchMemberOrder("member_1", "order_1", { memberNote: "x" }, now),
    ).rejects.toMatchObject({
      message: ORDER_EDIT_BLOCKED_MESSAGE,
      status: 422,
    });
  });

  it("moves MTO pickup date and notifies producer", async () => {
    mocks.findFirst.mockResolvedValue(mtoSliceOrder);
    mocks.materializeMtoSliceAndReserve.mockResolvedValue("slice_new");
    await patchMemberOrder(
      "member_1",
      "order_1",
      { pickupLocalDate: "2026-12-30" },
      now,
    );
    expect(mocks.releaseMtoDayCapForOrderBatch).toHaveBeenCalled();
    expect(mocks.materializeMtoSliceAndReserve).toHaveBeenCalled();
    expect(mocks.dispatchOrderUpdatedNotification).toHaveBeenCalledWith(
      expect.objectContaining({
        changes: expect.objectContaining({ pickupDate: true }),
      }),
    );
  });

  it("switches roving MTO location on the same pickup day", async () => {
    mocks.findFirst.mockResolvedValue(mtoSliceOrder);
    mocks.findOrCreateMtoSliceBatch.mockResolvedValue("slice_other_loc");
    await patchMemberOrder(
      "member_1",
      "order_1",
      { offeringBatchId: "offering_b" },
      now,
    );
    expect(mocks.assertRovingSiblingOfferingInTx).toHaveBeenCalled();
    expect(mocks.findOrCreateMtoSliceBatch).toHaveBeenCalled();
    expect(mocks.dispatchOrderUpdatedNotification).toHaveBeenCalledWith(
      expect.objectContaining({
        changes: expect.objectContaining({ pickupLocation: true }),
      }),
    );
  });

  it("reduces MTO quantity on the same pickup date via day-cap delta", async () => {
    mocks.findFirst.mockResolvedValue(mtoSliceOrder);
    await patchMemberOrder(
      "member_1",
      "order_1",
      { quantity: 1 },
      now,
    );
    expect(mocks.decrementMtoDayCapCommittedUnits).toHaveBeenCalled();
    expect(mocks.releaseMtoDayCapForOrderBatch).not.toHaveBeenCalled();
    expect(mocks.materializeMtoSliceAndReserve).not.toHaveBeenCalled();
    expect(mocks.dispatchOrderUpdatedNotification).toHaveBeenCalledWith(
      expect.objectContaining({
        changes: expect.objectContaining({ quantity: true, pickupDate: false }),
      }),
    );
  });

  it("rejects roving location switch on a different pickup day", async () => {
    mocks.findFirst.mockResolvedValue(mtoSliceOrder);
    await expect(
      patchMemberOrder(
        "member_1",
        "order_1",
        {
          offeringBatchId: "offering_b",
          pickupLocalDate: "2026-12-30",
        },
        now,
      ),
    ).rejects.toBeInstanceOf(OrderServiceError);
    expect(mocks.findOrCreateMtoSliceBatch).not.toHaveBeenCalled();
  });
});
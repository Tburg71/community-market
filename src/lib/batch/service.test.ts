import { beforeEach, describe, expect, it, vi } from "vitest";

import { BATCH_MODE_IMMUTABLE_MESSAGE } from "./types";
import {
  BatchServiceError,
  archiveProducerBatch,
  archiveProducerBatchGroup,
  deleteProducerBatch,
  deleteProducerBatchGroup,
  patchProducerBatch,
} from "./service";

vi.mock("@/lib/db", () => ({
  prisma: {
    batch: {
      findFirst: vi.fn(),
      findMany: vi.fn(),
      findUnique: vi.fn(),
      update: vi.fn(),
      updateMany: vi.fn(),
      delete: vi.fn(),
      deleteMany: vi.fn(),
    },
    order: {
      count: vi.fn(),
    },
    $transaction: vi.fn(),
  },
}));

import { prisma } from "@/lib/db";

describe("deleteProducerBatch", () => {
  beforeEach(() => {
    vi.mocked(prisma.batch.findFirst).mockReset();
    vi.mocked(prisma.$transaction).mockReset();
  });

  it("deletes open batch with zero orders", async () => {
    vi.mocked(prisma.batch.findFirst).mockResolvedValue({
      id: "b1",
      status: "open",
      archivedAt: null,
      mode: "batch",
      sourceOfferingBatchId: null,
      product: { producerId: "prod1" },
      _count: { orders: 0 },
    } as never);

    const txDelete = vi.fn().mockResolvedValue(undefined);
    vi.mocked(prisma.$transaction).mockImplementation(async (fn) => {
      if (typeof fn !== "function") return fn;
      return fn({
        batch: {
          findUnique: vi.fn().mockResolvedValue({
            id: "b1",
            status: "open",
            archivedAt: null,
            mode: "batch",
            sourceOfferingBatchId: null,
            _count: { orders: 0 },
          }),
          findMany: vi.fn(),
          deleteMany: vi.fn(),
          delete: txDelete,
        },
      });
    });

    await deleteProducerBatch("prod1", "b1");

    expect(txDelete).toHaveBeenCalledWith({ where: { id: "b1" } });
  });

  it("deletes MTO offering and deletable materialized slices", async () => {
    vi.mocked(prisma.batch.findFirst).mockResolvedValue({
      id: "offering",
      status: "open",
      archivedAt: null,
      mode: "made_to_order",
      sourceOfferingBatchId: null,
      product: { producerId: "prod1" },
      _count: { orders: 0 },
    } as never);

    const txDeleteMany = vi.fn().mockResolvedValue({ count: 1 });
    const txDelete = vi.fn().mockResolvedValue(undefined);
    vi.mocked(prisma.$transaction).mockImplementation(async (fn) => {
      if (typeof fn !== "function") return fn;
      return fn({
        batch: {
          findUnique: vi.fn().mockResolvedValue({
            id: "offering",
            status: "open",
            archivedAt: null,
            mode: "made_to_order",
            sourceOfferingBatchId: null,
            _count: { orders: 0 },
          }),
          findMany: vi.fn().mockResolvedValue([
            {
              id: "slice1",
              status: "open",
              archivedAt: null,
              _count: { orders: 0 },
            },
          ]),
          deleteMany: txDeleteMany,
          delete: txDelete,
        },
      });
    });

    await deleteProducerBatch("prod1", "offering");

    expect(txDeleteMany).toHaveBeenCalledWith({
      where: { sourceOfferingBatchId: "offering" },
    });
    expect(txDelete).toHaveBeenCalledWith({ where: { id: "offering" } });
  });

  it("rejects delete when orders exist", async () => {
    vi.mocked(prisma.batch.findFirst).mockResolvedValue({
      id: "b1",
      status: "open",
      archivedAt: null,
      mode: "batch",
      sourceOfferingBatchId: null,
      product: { producerId: "prod1" },
      _count: { orders: 1 },
    } as never);

    await expect(deleteProducerBatch("prod1", "b1")).rejects.toMatchObject({
      status: 422,
    } satisfies Partial<BatchServiceError>);
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });
});

describe("archiveProducerBatch", () => {
  beforeEach(() => {
    vi.mocked(prisma.batch.findFirst).mockReset();
    vi.mocked(prisma.batch.update).mockReset();
    vi.mocked(prisma.batch.updateMany).mockReset();
    vi.mocked(prisma.batch.findMany).mockReset();
    vi.mocked(prisma.order.count).mockReset();
    vi.mocked(prisma.$transaction).mockReset();
    vi.mocked(prisma.order.count).mockResolvedValue(0);
  });

  it("sets archivedAt for closed batch with orders", async () => {
    vi.mocked(prisma.batch.findFirst).mockResolvedValue({
      id: "b1",
      status: "closed",
      archivedAt: null,
      productId: "p1",
      creationEventId: "evt",
      pickupLocationId: "loc",
      mode: "batch",
      productionQuantity: 1,
      availableQuantity: 0,
      openAt: new Date(),
      closeAt: new Date(),
      readyAt: new Date(),
      effectivePickupWindow: {},
      pickupWindowOverride: null,
      paused: false,
      notes: null,
      createdAt: new Date(),
      readyActualAt: null,
      pickedUpAt: null,
      product: { id: "p1", name: "Eggs" },
      pickupLocation: {
        id: "loc",
        label: null,
        city: "Town",
        postalCode: "12345",
        state: "IL",
      },
      _count: { orders: 3 },
    } as never);
    const archived = new Date();
    const updatedRow = {
      id: "b1",
      productId: "p1",
      creationEventId: "evt",
      pickupLocationId: "loc",
      mode: "batch",
      productionQuantity: 1,
      availableQuantity: 0,
      openAt: new Date(),
      closeAt: new Date(),
      readyAt: new Date(),
      effectivePickupWindow: {},
      pickupWindowOverride: null,
      paused: false,
      notes: null,
      status: "closed",
      createdAt: new Date(),
      readyActualAt: null,
      pickedUpAt: null,
      archivedAt: archived,
      product: { id: "p1", name: "Eggs" },
      pickupLocation: {
        id: "loc",
        label: null,
        city: "Town",
        postalCode: "12345",
        state: "IL",
      },
    } as never;
    vi.mocked(prisma.$transaction).mockImplementation(async (fn) => {
      if (typeof fn !== "function") return fn;
      return fn({
        batch: {
          updateMany: vi.fn(),
          update: vi.fn().mockResolvedValue(updatedRow),
        },
      });
    });

    await archiveProducerBatch("prod1", "b1");

    expect(prisma.$transaction).toHaveBeenCalled();
  });

  it("archives cancelled MTO offering when orders exist on materialized slices only", async () => {
    vi.mocked(prisma.batch.findFirst).mockResolvedValue({
      id: "offering",
      status: "cancelled",
      archivedAt: null,
      productId: "p1",
      creationEventId: "evt",
      pickupLocationId: "loc",
      mode: "made_to_order",
      sourceOfferingBatchId: null,
      productionQuantity: null,
      availableQuantity: null,
      openAt: new Date(),
      closeAt: new Date(),
      readyAt: new Date(),
      effectivePickupWindow: null,
      pickupWindowOverride: null,
      paused: false,
      notes: null,
      createdAt: new Date(),
      readyActualAt: null,
      pickedUpAt: null,
      product: { id: "p1", name: "Bread" },
      pickupLocation: {
        id: "loc",
        label: null,
        city: "Town",
        postalCode: "12345",
        state: "IL",
      },
      _count: { orders: 0 },
    } as never);

    vi.mocked(prisma.batch.findMany).mockResolvedValue([
      {
        status: "cancelled",
        archivedAt: null,
        _count: { orders: 2 },
      },
    ] as never);
    vi.mocked(prisma.order.count).mockResolvedValue(2);

    const txUpdateMany = vi.fn().mockResolvedValue({ count: 1 });
    const txUpdate = vi.fn().mockResolvedValue({
      id: "offering",
      status: "cancelled",
      archivedAt: new Date(),
      productId: "p1",
      creationEventId: "evt",
      pickupLocationId: "loc",
      mode: "made_to_order",
      sourceOfferingBatchId: null,
      productionQuantity: null,
      availableQuantity: null,
      openAt: new Date(),
      closeAt: new Date(),
      readyAt: new Date(),
      effectivePickupWindow: null,
      pickupWindowOverride: null,
      paused: false,
      notes: null,
      createdAt: new Date(),
      readyActualAt: null,
      pickedUpAt: null,
      product: { id: "p1", name: "Bread" },
      pickupLocation: {
        id: "loc",
        label: null,
        city: "Town",
        postalCode: "12345",
        state: "IL",
      },
    } as never);

    vi.mocked(prisma.$transaction).mockImplementation(async (fn) => {
      if (typeof fn !== "function") return fn;
      return fn({
        batch: {
          updateMany: txUpdateMany,
          update: txUpdate,
        },
      });
    });

    await archiveProducerBatch("prod1", "offering");

    expect(txUpdateMany).toHaveBeenCalledWith({
      where: { sourceOfferingBatchId: "offering" },
      data: { archivedAt: expect.any(Date) },
    });
    expect(txUpdate).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: "offering" },
        data: { archivedAt: expect.any(Date) },
      }),
    );
  });
});

describe("deleteProducerBatchGroup", () => {
  beforeEach(() => {
    vi.mocked(prisma.batch.findMany).mockReset();
    vi.mocked(prisma.$transaction).mockReset();
  });

  it("deletes every batch when all qualify", async () => {
    vi.mocked(prisma.batch.findMany).mockResolvedValue([
      {
        id: "b1",
        status: "open",
        archivedAt: null,
        sourceOfferingBatchId: null,
        _count: { orders: 0 },
      },
      {
        id: "b2",
        status: "cancelled",
        archivedAt: null,
        sourceOfferingBatchId: null,
        _count: { orders: 0 },
      },
    ] as never);
    vi.mocked(prisma.$transaction).mockImplementation(async (fn) => {
      if (typeof fn !== "function") return fn;
      return fn({
        batch: {
          findUnique: vi.fn().mockResolvedValue(null),
          findMany: vi.fn().mockResolvedValue([]),
          deleteMany: vi.fn(),
          delete: vi.fn(),
        },
        batchCapacityPool: {
          delete: vi.fn().mockRejectedValue(new Error("not found")),
        },
      });
    });

    const result = await deleteProducerBatchGroup("prod1", "evt");

    expect(result.deletedCount).toBe(2);
    expect(prisma.$transaction).toHaveBeenCalled();
  });

  it("rejects when any batch is not deletable", async () => {
    vi.mocked(prisma.batch.findMany).mockResolvedValue([
      {
        id: "b1",
        status: "open",
        archivedAt: null,
        _count: { orders: 0 },
      },
      {
        id: "b2",
        status: "closed",
        archivedAt: null,
        _count: { orders: 0 },
      },
    ] as never);

    await expect(deleteProducerBatchGroup("prod1", "evt")).rejects.toMatchObject({
      status: 422,
    } satisfies Partial<BatchServiceError>);
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });
});

describe("archiveProducerBatchGroup", () => {
  beforeEach(() => {
    vi.mocked(prisma.batch.findMany).mockReset();
    vi.mocked(prisma.$transaction).mockReset();
  });

  it("archives every batch when all qualify", async () => {
    vi.mocked(prisma.batch.findMany).mockResolvedValue([
      {
        id: "b1",
        status: "closed",
        archivedAt: null,
        _count: { orders: 1 },
      },
      {
        id: "b2",
        status: "picked_up",
        archivedAt: null,
        _count: { orders: 0 },
      },
    ] as never);
    vi.mocked(prisma.$transaction).mockResolvedValue([] as never);

    const result = await archiveProducerBatchGroup("prod1", "evt");

    expect(result.archivedCount).toBe(2);
    expect(prisma.$transaction).toHaveBeenCalled();
  });

  it("rejects when any batch is delete-eligible instead of archivable", async () => {
    vi.mocked(prisma.batch.findMany).mockResolvedValue([
      {
        id: "b1",
        status: "open",
        archivedAt: null,
        _count: { orders: 0 },
      },
      {
        id: "b2",
        status: "closed",
        archivedAt: null,
        _count: { orders: 0 },
      },
    ] as never);

    await expect(archiveProducerBatchGroup("prod1", "evt")).rejects.toMatchObject(
      {
        status: 422,
      } satisfies Partial<BatchServiceError>,
    );
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });
});

describe("patchProducerBatch", () => {
  beforeEach(() => {
    vi.mocked(prisma.batch.findFirst).mockReset();
    vi.mocked(prisma.batch.update).mockReset();
  });

  it("rejects mode change after batch opens (UC-SC-19)", async () => {
    vi.mocked(prisma.batch.findFirst).mockResolvedValue({
      id: "b1",
      mode: "batch",
      status: "open",
      productId: "p1",
      product: { id: "p1", producerId: "prod1" },
    } as never);

    await expect(
      patchProducerBatch("prod1", "b1", { mode: "made_to_order" }),
    ).rejects.toMatchObject({
      message: BATCH_MODE_IMMUTABLE_MESSAGE,
      status: 422,
    } satisfies Partial<BatchServiceError>);

    expect(prisma.batch.update).not.toHaveBeenCalled();
  });
});
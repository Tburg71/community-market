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
      update: vi.fn(),
      delete: vi.fn(),
    },
    $transaction: vi.fn(),
  },
}));

import { prisma } from "@/lib/db";

describe("deleteProducerBatch", () => {
  beforeEach(() => {
    vi.mocked(prisma.batch.findFirst).mockReset();
    vi.mocked(prisma.batch.delete).mockReset();
  });

  it("deletes open batch with zero orders", async () => {
    vi.mocked(prisma.batch.findFirst).mockResolvedValue({
      id: "b1",
      status: "open",
      archivedAt: null,
      product: { producerId: "prod1" },
      _count: { orders: 0 },
    } as never);

    await deleteProducerBatch("prod1", "b1");

    expect(prisma.batch.delete).toHaveBeenCalledWith({ where: { id: "b1" } });
  });

  it("rejects delete when orders exist", async () => {
    vi.mocked(prisma.batch.findFirst).mockResolvedValue({
      id: "b1",
      status: "open",
      archivedAt: null,
      product: { producerId: "prod1" },
      _count: { orders: 1 },
    } as never);

    await expect(deleteProducerBatch("prod1", "b1")).rejects.toMatchObject({
      status: 422,
    } satisfies Partial<BatchServiceError>);
    expect(prisma.batch.delete).not.toHaveBeenCalled();
  });
});

describe("archiveProducerBatch", () => {
  beforeEach(() => {
    vi.mocked(prisma.batch.findFirst).mockReset();
    vi.mocked(prisma.batch.update).mockReset();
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
    vi.mocked(prisma.batch.update).mockResolvedValue({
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
    } as never);

    await archiveProducerBatch("prod1", "b1");

    expect(prisma.batch.update).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: "b1" },
        data: expect.objectContaining({ archivedAt: expect.any(Date) }),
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
        _count: { orders: 0 },
      },
      {
        id: "b2",
        status: "cancelled",
        archivedAt: null,
        _count: { orders: 0 },
      },
    ] as never);
    vi.mocked(prisma.$transaction).mockResolvedValue([] as never);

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
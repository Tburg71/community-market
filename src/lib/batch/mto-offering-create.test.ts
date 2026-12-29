import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/producer/capacity-limits", () => ({
  assertCanAddBatchForProduct: vi.fn().mockResolvedValue(undefined),
}));

vi.mock("@/lib/db", () => ({
  prisma: {
    product: { findFirst: vi.fn() },
    pickupLocation: { findFirst: vi.fn() },
    batch: { create: vi.fn() },
  },
}));

import { prisma } from "@/lib/db";

import { BatchServiceError, createBatch } from "./service";
import { computeMtoOfferingListingSchedule } from "./batch-schedule";

const pickupHours = [
  { day_of_week: "saturday" as const, start_time: "09:00", end_time: "12:00" },
];

describe("computeMtoOfferingListingSchedule", () => {
  it("rejects close not after open (A7)", () => {
    const now = new Date("2026-12-01T12:00:00.000Z");
    const openAt = new Date("2026-12-02T12:00:00.000Z");
    const explicitClose = new Date("2026-12-02T10:00:00.000Z");
    expect(() =>
      computeMtoOfferingListingSchedule({
        usState: "IL",
        closePattern: "explicit",
        explicitCloseAt: explicitClose,
        openAt,
        now,
      }),
    ).toThrow("Close time must be after open time");
  });

  it("derives listing close from days after open", () => {
    const now = new Date("2026-12-01T12:00:00.000Z");
    const schedule = computeMtoOfferingListingSchedule({
      usState: "IL",
      closePattern: "30d_after_open",
      now,
    });
    expect(schedule.closeAt.getTime()).toBeGreaterThan(schedule.openAt.getTime());
    expect(schedule.effectivePickupWindow).toBeNull();
  });
});

describe("createBatch — MTO offering", () => {
  beforeEach(() => {
    vi.mocked(prisma.product.findFirst).mockReset();
    vi.mocked(prisma.pickupLocation.findFirst).mockReset();
    vi.mocked(prisma.batch.create).mockReset();
  });

  it("persists offering fields without pickup window", async () => {
    vi.mocked(prisma.product.findFirst).mockResolvedValue({
      id: "p1",
      producerId: "prod1",
      status: "active",
    } as never);
    vi.mocked(prisma.pickupLocation.findFirst).mockResolvedValue({
      id: "l1",
      state: "IL",
      status: "active",
      pickupHours,
    } as never);
    vi.mocked(prisma.batch.create).mockResolvedValue({
      id: "b1",
      productId: "p1",
      creationEventId: "evt",
      pickupLocationId: "l1",
      mode: "made_to_order",
      productionQuantity: null,
      availableQuantity: null,
      leadTimeDays: 4,
      maxUnitsPerPickupDay: 10,
      maxPickupDaysAhead: null,
      sourceOfferingBatchId: null,
      openAt: new Date(),
      closeAt: new Date(),
      readyAt: new Date(),
      effectivePickupWindow: null,
      pickupWindowOverride: null,
      paused: false,
      notes: null,
      status: "scheduled",
      createdAt: new Date(),
      readyActualAt: null,
      pickedUpAt: null,
      archivedAt: null,
      product: { id: "p1", name: "Jam" },
      pickupLocation: {
        id: "l1",
        label: null,
        city: "Town",
        postalCode: "12345",
        state: "IL",
      },
    } as never);

    const now = new Date("2026-12-01T12:00:00.000Z");
    vi.setSystemTime(now);

    await createBatch("prod1", {
      productId: "p1",
      pickupLocationId: "l1",
      mode: "made_to_order",
      leadTimeDays: 4,
      maxUnitsPerPickupDay: 10,
      closePattern: "60d_after_open",
      closeAt: null,
      pickupWindowOverride: null,
      openAt: null,
      notes: null,
    });

    expect(prisma.batch.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          leadTimeDays: 4,
          maxUnitsPerPickupDay: 10,
          sourceOfferingBatchId: null,
          effectivePickupWindow: expect.anything(),
        }),
      }),
    );
  });

  it("maps schedule validation to 422", async () => {
    vi.mocked(prisma.product.findFirst).mockResolvedValue({
      id: "p1",
      status: "active",
    } as never);
    vi.mocked(prisma.pickupLocation.findFirst).mockResolvedValue({
      id: "l1",
      state: "IL",
      status: "active",
      pickupHours,
    } as never);

    const now = new Date("2026-12-01T12:00:00.000Z");
    vi.setSystemTime(now);

    await expect(
      createBatch("prod1", {
        productId: "p1",
        pickupLocationId: "l1",
        mode: "made_to_order",
        leadTimeDays: 2,
        closePattern: "explicit",
        closeAt: null,
        openAt: null,
        notes: null,
      }),
    ).rejects.toBeInstanceOf(BatchServiceError);
  });
});
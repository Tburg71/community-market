import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/producer/capacity-limits", () => ({
  assertCanAddBatchForProduct: vi.fn().mockResolvedValue(undefined),
}));

const batchCreateCalls: Array<{ data: Record<string, unknown> }> = [];
const poolCreateCalls: Array<{ data: Record<string, unknown> }> = [];

function makeSerializedBatch(
  pickupLocationId: string,
  leadTimeDays: number,
  maxUnitsPerPickupDay: number | null,
  maxPickupDaysAhead: number | null,
) {
  const now = new Date();
  return {
    id: `batch_${pickupLocationId}`,
    productId: "p1",
    creationEventId: "evt_1",
    pickupLocationId,
    mode: "made_to_order" as const,
    productionQuantity: null,
    availableQuantity: null,
    leadTimeDays,
    maxUnitsPerPickupDay,
    maxPickupDaysAhead,
    sourceOfferingBatchId: null,
    openAt: now,
    closeAt: new Date(now.getTime() + 86_400_000),
    readyAt: now,
    effectivePickupWindow: null,
    pickupWindowOverride: null,
    paused: false,
    notes: null,
    status: "open" as const,
    createdAt: now,
    readyActualAt: null,
    pickedUpAt: null,
    archivedAt: null,
    product: { id: "p1", name: "Jam" },
    pickupLocation: {
      id: pickupLocationId,
      label: pickupLocationId,
      city: "Town",
      postalCode: "62704",
      state: "IL",
    },
  };
}

vi.mock("@/lib/db", () => ({
  prisma: {
    product: { findFirst: vi.fn() },
    pickupLocation: { findMany: vi.fn() },
    $transaction: vi.fn(
      async (fn: (tx: {
        batchCapacityPool: { create: (args: unknown) => Promise<unknown> };
        batch: { create: (args: unknown) => Promise<unknown> };
      }) => Promise<unknown>) => {
        const tx = {
          batchCapacityPool: {
            create: vi.fn(async (args: { data: Record<string, unknown> }) => {
              poolCreateCalls.push(args);
              return args;
            }),
          },
          batch: {
            create: vi.fn(async (args: { data: Record<string, unknown> }) => {
              batchCreateCalls.push(args);
              const locId = String(args.data.pickupLocationId);
              return makeSerializedBatch(
                locId,
                Number(args.data.leadTimeDays),
                (args.data.maxUnitsPerPickupDay as number | null) ?? null,
                (args.data.maxPickupDaysAhead as number | null) ?? null,
              );
            }),
          },
        };
        return fn(tx);
      },
    ),
  },
}));

import { prisma } from "@/lib/db";

import { createRovingMultiBatches } from "./roving-capacity-group";

const pickupHours = [
  { day_of_week: "saturday" as const, start_time: "09:00", end_time: "12:00" },
];

describe("createRovingMultiBatches — MTO offerings", () => {
  beforeEach(() => {
    batchCreateCalls.length = 0;
    poolCreateCalls.length = 0;
    vi.mocked(prisma.product.findFirst).mockReset();
    vi.mocked(prisma.pickupLocation.findMany).mockReset();
  });

  it("persists MTO fields on each offering batch, not only the pool", async () => {
    vi.mocked(prisma.product.findFirst).mockResolvedValue({
      id: "p1",
      producerId: "prod1",
      status: "active",
    } as never);
    vi.mocked(prisma.pickupLocation.findMany).mockResolvedValue([
      {
        id: "loc_a",
        producerId: "prod1",
        label: "North",
        city: "A",
        state: "IL",
        status: "active",
        pickupHours,
      },
      {
        id: "loc_b",
        producerId: "prod1",
        label: "South",
        city: "B",
        state: "IL",
        status: "active",
        pickupHours,
      },
    ] as never);

    const now = new Date("2026-12-20T18:00:00.000Z");
    vi.setSystemTime(now);

    const result = await createRovingMultiBatches("prod1", {
      productId: "p1",
      mode: "made_to_order",
      capacitySharing: true,
      locationIds: ["loc_a", "loc_b"],
      fromDate: "2026-12-22",
      toDate: "2026-12-28",
      frequency: "weekly",
      closePattern: "30d_after_open",
      leadTimeDays: 5,
      maxUnitsPerPickupDay: 8,
      maxPickupDaysAhead: 14,
    });

    expect(result.created).toHaveLength(2);
    expect(batchCreateCalls).toHaveLength(2);
    for (const call of batchCreateCalls) {
      expect(call.data).toMatchObject({
        mode: "made_to_order",
        leadTimeDays: 5,
        maxUnitsPerPickupDay: 8,
        maxPickupDaysAhead: 14,
        sourceOfferingBatchId: null,
      });
    }
    expect(poolCreateCalls[0]?.data).toMatchObject({
      leadTimeDays: 5,
      maxUnitsPerPickupDay: 8,
      maxPickupDaysAhead: 14,
    });
    expect(result.created[0]?.leadTimeDays).toBe(5);
    expect(result.created[1]?.leadTimeDays).toBe(5);
  });
});
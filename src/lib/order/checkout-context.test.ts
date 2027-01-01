import { beforeEach, describe, expect, it, vi } from "vitest";

const resolveEffectiveBatchAvailableQuantity = vi.fn();

vi.mock("@/lib/batch/capacity-pool", () => ({
  resolveEffectiveBatchAvailableQuantity: (
    ...args: unknown[]
  ) => resolveEffectiveBatchAvailableQuantity(...args),
}));

vi.mock("@/lib/batch/case3-pool", () => ({
  findCase3Pool: vi.fn().mockResolvedValue(null),
  isCase3AnchorBatch: vi.fn().mockReturnValue(false),
}));

vi.mock("@/lib/batch/mto-eligible-pickup-dates-service", () => ({
  loadMtoOfferingDynamicCapacity: vi.fn(),
}));

vi.mock("./active-bids", () => ({
  batchHasActiveBids: vi.fn().mockResolvedValue(false),
}));

vi.mock("@/lib/db", () => ({
  prisma: {
    person: { findUnique: vi.fn() },
    batch: { findFirst: vi.fn() },
  },
}));

import { prisma } from "@/lib/db";

import { loadCheckoutContext } from "./checkout-context";

const closeFuture = new Date("2027-01-20T12:00:00.000Z");
const openPast = new Date("2026-12-01T12:00:00.000Z");

describe("loadCheckoutContext roving pool stock (CMC-177)", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(prisma.person.findUnique).mockResolvedValue({
      postalCode: "62704",
    } as never);
    vi.mocked(prisma.batch.findFirst).mockResolvedValue({
      id: "batch_roving",
      productId: "prod_1",
      creationEventId: "evt_pool",
      status: "open",
      paused: false,
      closeAt: closeFuture,
      openAt: openPast,
      mode: "batch",
      availableQuantity: null,
      effectivePickupWindow: {
        start_ts: "2026-12-12T14:00:00.000Z",
        end_ts: "2026-12-12T17:00:00.000Z",
      },
      leadTimeDays: null,
      sourceOfferingBatchId: null,
      product: {
        id: "prod_1",
        status: "active",
        sizeValue: 1,
        sizeUnit: "lb",
        sizeUnitNote: null,
        channels: [
          { channel: "buy_now", enabled: true, config: { price_cents: 500 } },
        ],
        media: [],
        producer: {
          displayName: "Farm",
          producerDeliveryConfig: null,
        },
      },
      pickupLocation: {
        label: "Barn",
        streetAddress: "1 Main",
        city: "Springfield",
        postalCode: "62704",
        state: "IL",
      },
    } as never);
  });

  it("uses shared pool quantity when row available_quantity is null", async () => {
    resolveEffectiveBatchAvailableQuantity.mockResolvedValue(4);

    const ctx = await loadCheckoutContext(
      "member_1",
      "prod_1",
      "batch_roving",
      "buy_now",
    );

    expect(resolveEffectiveBatchAvailableQuantity).toHaveBeenCalledWith(
      "evt_pool",
      null,
    );
    expect(ctx?.batch.soldOut).toBe(false);
    expect(ctx?.batch.maxQuantity).toBe(4);
    expect(ctx?.batch.availableQuantity).toBe(4);
  });

  it("marks sold out when pooled stock is zero", async () => {
    resolveEffectiveBatchAvailableQuantity.mockResolvedValue(0);

    const ctx = await loadCheckoutContext(
      "member_1",
      "prod_1",
      "batch_roving",
      "buy_now",
    );

    expect(ctx?.batch.soldOut).toBe(true);
  });
});
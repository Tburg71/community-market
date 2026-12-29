import { beforeEach, describe, expect, it, vi } from "vitest";

import {
  buildProductDetailOpenAuction,
  loadMemberProductDetail,
} from "./product-detail-service";

describe("buildProductDetailOpenAuction", () => {
  const now = new Date("2026-06-01T12:00:00.000Z");

  it("builds summary with minimum bid from reserve when no high bid", () => {
    const summary = buildProductDetailOpenAuction({
      auctionId: "auc_1",
      endsAt: new Date("2026-06-02T12:00:00.000Z"),
      reserveCents: 2500,
      currentHighCents: null,
      incrementCents: 100,
      memberBidRef: null,
      now,
    });
    expect(summary).toMatchObject({
      auctionId: "auc_1",
      currentHighCents: null,
      minimumBidCents: 2500,
      memberHasActiveBid: false,
      memberBidRef: null,
    });
  });

  it("returns null when auction has ended", () => {
    const summary = buildProductDetailOpenAuction({
      auctionId: "auc_1",
      endsAt: new Date("2026-05-01T12:00:00.000Z"),
      reserveCents: null,
      currentHighCents: 1000,
      incrementCents: 100,
      memberBidRef: "bid_1",
      now,
    });
    expect(summary).toBeNull();
  });
});

const loadMtoDynamicCapacity = vi.hoisted(() => vi.fn());

vi.mock("@/lib/batch/mto-eligible-pickup-dates-service", async (importOriginal) => {
  const actual =
    await importOriginal<
      typeof import("@/lib/batch/mto-eligible-pickup-dates-service")
    >();
  return {
    ...actual,
    loadMtoOfferingDynamicCapacity: (...args: unknown[]) =>
      loadMtoDynamicCapacity(...args),
  };
});

const personFindUnique = vi.fn();
const productFindFirst = vi.fn();
const skillFindMany = vi.fn();
const orderItemCount = vi.fn();
const subscriptionFindFirst = vi.fn();
const auctionFindMany = vi.fn();
const systemConfigFindUnique = vi.fn();
const bidFindMany = vi.fn();
const batchActiveGroup = vi.fn();
const queueEntryFindFirst = vi.fn();

vi.mock("@/lib/order/batch-active-bid-flags", () => ({
  batchIdsWithActiveBids: (...args: unknown[]) => batchActiveGroup(...args),
}));

vi.mock("@/lib/db", () => ({
  prisma: {
    person: { findUnique: (...args: unknown[]) => personFindUnique(...args) },
    product: { findFirst: (...args: unknown[]) => productFindFirst(...args) },
    skillWanted: { findMany: (...args: unknown[]) => skillFindMany(...args) },
    orderItem: { count: (...args: unknown[]) => orderItemCount(...args) },
    productSubscription: {
      findFirst: (...args: unknown[]) => subscriptionFindFirst(...args),
    },
    auction: { findMany: (...args: unknown[]) => auctionFindMany(...args) },
    systemConfig: {
      findUnique: (...args: unknown[]) => systemConfigFindUnique(...args),
    },
    bid: { findMany: (...args: unknown[]) => bidFindMany(...args) },
    queueEntry: {
      findFirst: (...args: unknown[]) => queueEntryFindFirst(...args),
    },
    batchCapacityPool: {
      findMany: vi.fn().mockResolvedValue([]),
    },
  },
}));

describe("loadMemberProductDetail open auction DTO", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    batchActiveGroup.mockResolvedValue(new Set());
    personFindUnique.mockImplementation(
      async (args: { where: { id: string } }) => {
        if (args.where.id === "member_1") {
          return { postalCode: "62704" };
        }
        return {
          id: "producer_1",
          displayName: "Rosa",
          trustBadgeTier: "new",
          producerProfile: null,
          producerDeliveryConfig: null,
          paymentQrs: [],
        };
      },
    );
    subscriptionFindFirst.mockResolvedValue(null);
    queueEntryFindFirst.mockResolvedValue(null);
    skillFindMany.mockResolvedValue([]);
    orderItemCount.mockResolvedValue(0);
    systemConfigFindUnique.mockResolvedValue({ auctionBidMinimumCents: 100 });
  });

  it("includes openAuction on batch rows when auction channel is enabled", async () => {
    const endsAt = new Date(Date.now() + 86_400_000);
    productFindFirst.mockResolvedValue({
      id: "prod_1",
      producerId: "producer_1",
      status: "active",
      name: "Milk",
      description: null,
      grouping: "food",
      sizeValue: { toString: () => "1" },
      sizeUnit: "gallon",
      sizeUnitNote: null,
      createdAt: new Date(),
      deliveryAvailable: false,
      deliveryRadiusZipsOverride: null,
      deliveryFeeCentsOverride: null,
      acceptTrade: false,
      channels: [
        {
          channel: "buy_now",
          enabled: true,
          config: { price_cents: 800 },
        },
        { channel: "auction", enabled: true, config: {} },
      ],
      media: [],
      batches: [
        {
          id: "batch_1",
          status: "open",
          mode: "batch",
          productionQuantity: 3,
          availableQuantity: 3,
          paused: false,
          closeAt: new Date(Date.now() + 7 * 86_400_000),
          openAt: new Date(Date.now() - 86_400_000),
          effectivePickupWindow: {
            start_ts: new Date(Date.now() + 3 * 86_400_000).toISOString(),
            end_ts: new Date(Date.now() + 3 * 86_400_000 + 3_600_000).toISOString(),
          },
          pickupLocation: {
            label: "Farm stand",
            streetAddress: "1 Main St",
            city: "Springfield",
            postalCode: "62704",
            state: "IL",
          },
        },
      ],
    });
    auctionFindMany.mockResolvedValue([
      {
        id: "auc_1",
        batchId: "batch_1",
        endsAt,
        reserveCents: 500,
      },
    ]);
    bidFindMany.mockImplementation(
      async (args: { where?: { memberId?: string } }) => {
        if (args.where?.memberId) {
          return [];
        }
        return [{ auctionId: "auc_1", amountCents: 1200 }];
      },
    );

    const detail = await loadMemberProductDetail("member_1", "prod_1");

    expect(detail?.canBid).toBe(true);
    expect(detail?.batches[0]?.openAuction).toMatchObject({
      auctionId: "auc_1",
      currentHighCents: 1200,
      minimumBidCents: 1300,
      memberHasActiveBid: false,
    });
    expect(auctionFindMany).toHaveBeenCalled();
  });
});

describe("loadMemberProductDetail roving MTO offerings", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    batchActiveGroup.mockResolvedValue(new Set());
    auctionFindMany.mockResolvedValue([]);
    bidFindMany.mockResolvedValue([]);
    loadMtoDynamicCapacity.mockResolvedValue({
      totalRemaining: null,
      maxSingleDayRemaining: null,
      hasCapacityForQuantity: () => true,
    });
    personFindUnique.mockImplementation(
      async (args: { where: { id: string } }) => {
        if (args.where.id === "member_1") {
          return { postalCode: "62704" };
        }
        return {
          id: "producer_1",
          displayName: "Rosa",
          trustBadgeTier: "new",
          producerProfile: null,
          producerDeliveryConfig: null,
          paymentQrs: [],
        };
      },
    );
    subscriptionFindFirst.mockResolvedValue(null);
    queueEntryFindFirst.mockResolvedValue(null);
    skillFindMany.mockResolvedValue([]);
    orderItemCount.mockResolvedValue(0);
    systemConfigFindUnique.mockResolvedValue({ auctionBidMinimumCents: 100 });
  });

  it("returns buyable mtoOfferings per location when leadTimeDays is set on batches", async () => {
    const openAt = new Date(Date.now() - 86_400_000);
    const closeAt = new Date(Date.now() + 30 * 86_400_000);
    const sharedEvent = "roving-evt-1";

    productFindFirst.mockResolvedValue({
      id: "prod_roving",
      producerId: "producer_1",
      status: "active",
      name: "Weekly roast",
      description: null,
      grouping: "food",
      sizeValue: { toString: () => "1" },
      sizeUnit: "lb",
      sizeUnitNote: null,
      createdAt: new Date(),
      deliveryAvailable: false,
      deliveryRadiusZipsOverride: null,
      deliveryFeeCentsOverride: null,
      acceptTrade: false,
      channels: [
        { channel: "buy_now", enabled: true, config: { price_cents: 1800 } },
      ],
      media: [],
      batches: [
        {
          id: "mto_north",
          creationEventId: sharedEvent,
          status: "open",
          mode: "made_to_order",
          sourceOfferingBatchId: null,
          leadTimeDays: 3,
          productionQuantity: null,
          availableQuantity: null,
          paused: false,
          closeAt,
          openAt,
          effectivePickupWindow: null,
          pickupLocation: {
            label: "North market",
            streetAddress: "1 North Rd",
            city: "Northville",
            postalCode: "62701",
            state: "IL",
          },
        },
        {
          id: "mto_south",
          creationEventId: sharedEvent,
          status: "open",
          mode: "made_to_order",
          sourceOfferingBatchId: null,
          leadTimeDays: 3,
          productionQuantity: null,
          availableQuantity: null,
          paused: false,
          closeAt,
          openAt,
          effectivePickupWindow: null,
          pickupLocation: {
            label: "South market",
            streetAddress: "2 South Rd",
            city: "Southville",
            postalCode: "62702",
            state: "IL",
          },
        },
      ],
    });

    const detail = await loadMemberProductDetail("member_1", "prod_roving");

    expect(detail?.batches).toHaveLength(0);
    expect(detail?.mtoOfferings).toHaveLength(2);
    expect(detail?.mtoOffering).toMatchObject({
      id: "mto_north",
      leadTimeDays: 3,
      acceptingOrders: true,
      soldOut: false,
    });
    expect(loadMtoDynamicCapacity).toHaveBeenCalledTimes(2);
    for (const offering of detail?.mtoOfferings ?? []) {
      expect(offering.acceptingOrders).toBe(true);
      expect(offering.leadTimeDays).toBe(3);
    }
  });

  it("omits offerings when leadTimeDays is null on MTO batches (broken roving create)", async () => {
    const openAt = new Date(Date.now() - 86_400_000);
    const closeAt = new Date(Date.now() + 30 * 86_400_000);

    productFindFirst.mockResolvedValue({
      id: "prod_broken",
      producerId: "producer_1",
      status: "active",
      name: "Broken MTO",
      description: null,
      grouping: "food",
      sizeValue: { toString: () => "1" },
      sizeUnit: "lb",
      sizeUnitNote: null,
      createdAt: new Date(),
      deliveryAvailable: false,
      deliveryRadiusZipsOverride: null,
      deliveryFeeCentsOverride: null,
      acceptTrade: false,
      channels: [
        { channel: "buy_now", enabled: true, config: { price_cents: 1800 } },
      ],
      media: [],
      batches: [
        {
          id: "mto_broken",
          creationEventId: "evt_broken",
          status: "open",
          mode: "made_to_order",
          sourceOfferingBatchId: null,
          leadTimeDays: null,
          productionQuantity: null,
          availableQuantity: null,
          paused: false,
          closeAt,
          openAt,
          effectivePickupWindow: null,
          pickupLocation: {
            label: "North market",
            streetAddress: "1 North Rd",
            city: "Northville",
            postalCode: "62701",
            state: "IL",
          },
        },
      ],
    });

    const detail = await loadMemberProductDetail("member_1", "prod_broken");

    expect(detail?.mtoOfferings).toHaveLength(0);
    expect(detail?.mtoOffering).toBeNull();
    expect(loadMtoDynamicCapacity).not.toHaveBeenCalled();
  });
});
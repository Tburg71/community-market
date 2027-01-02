import type { BatchStatus } from "@prisma/client";

import { loadCapacityPoolsByCreationEventIds } from "@/lib/batch/capacity-pool";
import { isCase3MaterializedHandoffBatch } from "@/lib/batch/case3-pool";
import { loadMtoOfferingDynamicCapacity } from "@/lib/batch/mto-eligible-pickup-dates-service";
import { isBatchAcceptingOrders } from "@/lib/batch/order-acceptance";
import { memberBuyableBatchWhere } from "@/lib/batch/producer-batch-retention";
import { isBatchCloseDue } from "@/lib/batch/transitions";
import { prisma } from "@/lib/db";
import { serializeDeliveryConfig } from "@/lib/delivery-config/serialize";
import {
  buildBrowseCatalogItem,
  pickupWindowStart,
} from "@/lib/member/browse-catalog";
import { minimumBidCents } from "@/lib/bid/minimum";
import { productDetailDeliveryLines } from "@/lib/member/delivery-eligibility";
import { formatPaymentAcceptsLine } from "@/lib/payment-qr/display";
import { batchIdsWithActiveBids } from "@/lib/order/batch-active-bid-flags";
import { evaluateQueueJoinEligibility } from "@/lib/queue/eligibility";

const DETAIL_BATCH_STATUSES: BatchStatus[] = ["open", "scheduled"];

export type ProductDetailOpenAuction = {
  auctionId: string;
  endsAt: string;
  currentHighCents: number | null;
  minimumBidCents: number;
  memberHasActiveBid: boolean;
  memberBidRef: string | null;
};

export type ProductDetailMtoOffering = {
  id: string;
  leadTimeDays: number;
  locationLabel: string;
  city: string;
  postalCode: string;
  state: string;
  availableQuantity: number | null;
  acceptingOrders: boolean;
  orderingClosed: boolean;
  soldOut: boolean;
  closeAt: string;
};

export type ProductDetailBatch = {
  id: string;
  status: BatchStatus;
  mode: string;
  availableQuantity: number | null;
  pickupStart: string | null;
  pickupEnd: string | null;
  pickupLabel: string;
  locationLabel: string;
  city: string;
  postalCode: string;
  state: string;
  soldOut: boolean;
  orderingClosed: boolean;
  acceptingOrders: boolean;
  closeAt: string;
  hasActiveBid: boolean;
  openAuction: ProductDetailOpenAuction | null;
  memberPicksHandoffDate?: boolean;
};

export type ProductDetailDto = {
  product: ReturnType<typeof buildBrowseCatalogItem>;
  media: Array<{
    id: string;
    kind: "image" | "video";
    url: string;
    posterUrl: string | null;
    position: number;
  }>;
  deliveryLines: ReturnType<typeof productDetailDeliveryLines>;
  batches: ProductDetailBatch[];
  /** All open MTO offering batches (e.g. one per roving location). */
  mtoOfferings: ProductDetailMtoOffering[];
  /** Primary offering for backward compatibility — first buyable, else first. */
  mtoOffering: ProductDetailMtoOffering | null;
  subscribed: boolean;
  producerSkills: string[];
  producerTagline: string | null;
  canBid: boolean;
  canJoinQueue: boolean;
  memberQueueEntry: { id: string; position: number } | null;
  paymentAcceptsLine: string | null;
};

export function buildProductDetailOpenAuction(input: {
  auctionId: string;
  endsAt: Date;
  reserveCents: number | null;
  currentHighCents: number | null;
  incrementCents: number;
  memberBidRef: string | null;
  now: Date;
}): ProductDetailOpenAuction | null {
  if (input.endsAt.getTime() <= input.now.getTime()) {
    return null;
  }
  const minimum = minimumBidCents({
    currentHighCents: input.currentHighCents,
    reserveCents: input.reserveCents,
    incrementCents: input.incrementCents,
  });
  return {
    auctionId: input.auctionId,
    endsAt: input.endsAt.toISOString(),
    currentHighCents: input.currentHighCents,
    minimumBidCents: minimum,
    memberHasActiveBid: input.memberBidRef != null,
    memberBidRef: input.memberBidRef,
  };
}

function pickupEndTs(window: unknown): Date | null {
  if (
    typeof window === "object" &&
    window !== null &&
    "end_ts" in window &&
    typeof (window as { end_ts?: string }).end_ts === "string"
  ) {
    const d = new Date((window as { end_ts: string }).end_ts);
    return Number.isNaN(d.getTime()) ? null : d;
  }
  return null;
}

export async function loadMemberProductDetail(
  memberId: string,
  productId: string,
): Promise<ProductDetailDto | null> {
  const [person, product, subscription, memberQueueEntry] = await Promise.all([
    prisma.person.findUnique({
      where: { id: memberId },
      select: { postalCode: true },
    }),
    prisma.product.findFirst({
      where: { id: productId, status: "active" },
      include: {
        channels: true,
        media: { orderBy: { position: "asc" } },
        batches: {
          where: {
            status: { in: DETAIL_BATCH_STATUSES },
            paused: false,
            ...memberBuyableBatchWhere,
          },
          include: {
            pickupLocation: true,
          },
        },
      },
    }),
    prisma.productSubscription.findFirst({
      where: {
        memberId,
        productId,
        status: "active",
      },
    }),
    prisma.queueEntry.findFirst({
      where: {
        memberId,
        productId,
        status: { in: ["waiting", "notified"] },
      },
      select: { id: true, position: true },
    }),
  ]);

  if (!product || !person) {
    return null;
  }

  const producer = await prisma.person.findUnique({
    where: { id: product.producerId },
    select: {
      id: true,
      displayName: true,
      trustBadgeTier: true,
      producerProfile: {
        select: {
          slug: true,
          tagline: true,
          logoMediaUpload: {
            select: { processedUrl: true, sourceUrl: true },
          },
        },
      },
      producerDeliveryConfig: true,
      paymentQrs: {
        where: { status: "active" },
        orderBy: { createdAt: "asc" },
        select: { platform: true },
      },
    },
  });
  if (!producer) return null;

  const paymentAcceptsLine = formatPaymentAcceptsLine(
    producer.paymentQrs.map((qr) => qr.platform),
  );

  const skills = await prisma.skillWanted.findMany({
    where: { producerId: producer.id, status: "active" },
    orderBy: { createdAt: "desc" },
    take: 3,
    select: { skill: true },
  });

  const orderCount = await prisma.orderItem.count({
    where: {
      productId: product.id,
      order: { status: { not: "cancelled" } },
    },
  });

  const firstLocation = product.batches[0]?.pickupLocation;
  const capacityPoolsByCreationEventId =
    await loadCapacityPoolsByCreationEventIds([
      ...new Set(product.batches.map((b) => b.creationEventId)),
    ]);
  const catalogItem = buildBrowseCatalogItem({
    product,
    capacityPoolsByCreationEventId,
    producer: {
      id: producer.id,
      displayName: producer.displayName,
      trustBadgeTier: producer.trustBadgeTier,
      producerProfile: producer.producerProfile
        ? {
            slug: producer.producerProfile.slug,
            logoMediaUpload: producer.producerProfile.logoMediaUpload,
          }
        : null,
      producerDeliveryConfig: producer.producerDeliveryConfig
        ? serializeDeliveryConfig(producer.producerDeliveryConfig)
        : null,
    },
    pickupCityZip: {
      city: firstLocation?.city ?? null,
      postalCode: firstLocation?.postalCode ?? null,
    },
    orderCount,
    memberPostalCode: person.postalCode,
  });

  const detailNow = new Date();
  const batchIds = product.batches.map((b) => b.id);
  const [activeBidBatchIds, openAuctionByBatchId] = await Promise.all([
    batchIdsWithActiveBids(batchIds),
    loadOpenAuctionSummariesByBatch({
      batchIds,
      memberId,
      auctionChannelEnabled: product.channels.some(
        (c) => c.channel === "auction" && c.enabled,
      ),
      now: detailNow,
    }),
  ]);

  const listingBatches = product.batches.filter(
    (batch) =>
      batch.mode === "batch" ||
      (batch.mode === "made_to_order" && batch.sourceOfferingBatchId == null),
  );

  const mtoOfferingRows = listingBatches.filter(
    (b) => b.mode === "made_to_order" && b.leadTimeDays != null,
  );

  const mtoDynamicCapacityByBatchId = new Map<
    string,
    Awaited<ReturnType<typeof loadMtoOfferingDynamicCapacity>>
  >();
  await Promise.all(
    mtoOfferingRows.map(async (row) => {
      const capacity = await loadMtoOfferingDynamicCapacity(row.id, detailNow);
      mtoDynamicCapacityByBatchId.set(row.id, capacity);
    }),
  );

  const capacityPools = capacityPoolsByCreationEventId;

  const batches: ProductDetailBatch[] = listingBatches
    .filter((batch) => {
      if (batch.mode !== "batch") return false;
      const pool = capacityPools.get(batch.creationEventId);
      if (
        pool?.memberPicksHandoffDate &&
        isCase3MaterializedHandoffBatch(batch, true)
      ) {
        return false;
      }
      return true;
    })
    .map((batch) => {
      const start = pickupWindowStart(batch.effectivePickupWindow);
      const end = pickupEndTs(batch.effectivePickupWindow);
      const acceptingOrders = isBatchAcceptingOrders({
        status: batch.status,
        paused: batch.paused,
        closeAt: batch.closeAt,
        openAt: batch.openAt,
        now: detailNow,
      });
      const orderingClosed =
        batch.status === "open" &&
        isBatchCloseDue(batch.closeAt, detailNow);
      const pool = capacityPools.get(batch.creationEventId);
      const availableQuantity =
        pool?.availableQuantity ?? batch.availableQuantity;
      const case3Pool = pool?.memberPicksHandoffDate === true;
      const soldOut =
        acceptingOrders &&
        batch.mode === "batch" &&
        (availableQuantity ?? 0) <= 0;
      return {
        id: batch.id,
        status: batch.status,
        mode: batch.mode,
        availableQuantity,
        pickupStart: start?.toISOString() ?? null,
        pickupEnd: end?.toISOString() ?? null,
        pickupLabel: case3Pool
          ? "Choose pickup day at checkout"
          : start
            ? new Intl.DateTimeFormat("en-US", {
                weekday: "short",
                month: "short",
                day: "numeric",
              }).format(start)
            : "TBD",
        locationLabel:
          batch.pickupLocation.label ??
          batch.pickupLocation.streetAddress,
        city: batch.pickupLocation.city,
        postalCode: batch.pickupLocation.postalCode,
        state: batch.pickupLocation.state,
        soldOut,
        orderingClosed,
        acceptingOrders,
        closeAt: batch.closeAt.toISOString(),
        hasActiveBid: activeBidBatchIds.has(batch.id),
        openAuction: openAuctionByBatchId.get(batch.id) ?? null,
        memberPicksHandoffDate: case3Pool || undefined,
      };
    })
    .sort((a, b) => {
      const ta = a.pickupStart ? new Date(a.pickupStart).getTime() : Infinity;
      const tb = b.pickupStart ? new Date(b.pickupStart).getTime() : Infinity;
      return ta - tb;
    });

  const mtoOfferings: ProductDetailMtoOffering[] = mtoOfferingRows.map(
    (batch) => {
      const mtoDynamicCapacity = mtoDynamicCapacityByBatchId.get(batch.id);
      const acceptingOrders = isBatchAcceptingOrders({
        status: batch.status,
        paused: batch.paused,
        closeAt: batch.closeAt,
        openAt: batch.openAt,
        now: detailNow,
      });
      const orderingClosed =
        batch.status === "open" && isBatchCloseDue(batch.closeAt, detailNow);
      const soldOut =
        acceptingOrders &&
        mtoDynamicCapacity != null &&
        !mtoDynamicCapacity.hasCapacityForQuantity(1);
      const availableQuantity = mtoDynamicCapacity?.totalRemaining ?? null;
      return {
        id: batch.id,
        leadTimeDays: batch.leadTimeDays ?? 0,
        locationLabel:
          batch.pickupLocation.label ?? batch.pickupLocation.streetAddress,
        city: batch.pickupLocation.city,
        postalCode: batch.pickupLocation.postalCode,
        state: batch.pickupLocation.state,
        availableQuantity,
        acceptingOrders,
        orderingClosed,
        soldOut,
        closeAt: batch.closeAt.toISOString(),
      };
    },
  );

  const mtoOfferingBuyable = (o: ProductDetailMtoOffering) =>
    o.acceptingOrders && !o.soldOut && !o.orderingClosed;
  const mtoOffering =
    mtoOfferings.find(mtoOfferingBuyable) ?? mtoOfferings[0] ?? null;

  const openBatchesForQueue = listingBatches
    .filter((b) => b.status === "open" && !b.paused)
    .map((b) => {
      const pool = capacityPools.get(b.creationEventId);
      return {
        status: b.status,
        mode: b.mode,
        productionQuantity:
          pool?.productionQuantity ?? b.productionQuantity,
        availableQuantity: pool?.availableQuantity ?? b.availableQuantity,
        paused: b.paused,
        closeAt: b.closeAt,
        openAt: b.openAt,
      };
    });
  const queueEligibility = evaluateQueueJoinEligibility(
    openBatchesForQueue,
    detailNow,
  );

  return {
    product: catalogItem,
    media: product.media.map((m) => ({
      id: m.id,
      kind: m.kind,
      url: m.url,
      posterUrl: m.posterUrl,
      position: m.position,
    })),
    deliveryLines: productDetailDeliveryLines(
      catalogItem.effectiveDelivery,
      person.postalCode,
    ),
    batches,
    mtoOfferings,
    mtoOffering,
    subscribed: Boolean(subscription),
    producerSkills: skills.map((s) => s.skill),
    producerTagline: producer.producerProfile?.tagline ?? null,
    canBid: producer.id !== memberId,
    canJoinQueue: queueEligibility.allowed,
    memberQueueEntry: memberQueueEntry
      ? { id: memberQueueEntry.id, position: memberQueueEntry.position }
      : null,
    paymentAcceptsLine,
  };
}

async function loadOpenAuctionSummariesByBatch(input: {
  batchIds: string[];
  memberId: string;
  auctionChannelEnabled: boolean;
  now: Date;
}): Promise<Map<string, ProductDetailOpenAuction>> {
  const result = new Map<string, ProductDetailOpenAuction>();
  if (!input.auctionChannelEnabled || input.batchIds.length === 0) {
    return result;
  }

  const openAuctions = await prisma.auction.findMany({
    where: {
      batchId: { in: input.batchIds },
      status: "open",
      endsAt: { gt: input.now },
    },
    select: {
      id: true,
      batchId: true,
      endsAt: true,
      reserveCents: true,
    },
  });
  if (openAuctions.length === 0) {
    return result;
  }

  const auctionIds = openAuctions.map((a) => a.id);
  const config = await prisma.systemConfig.findUnique({ where: { id: 1 } });
  const incrementCents = config?.auctionBidMinimumCents ?? 100;

  const [highBids, memberBids] = await Promise.all([
    prisma.bid.findMany({
      where: {
        auctionId: { in: auctionIds },
        status: { in: ["active", "provisional"] },
      },
      orderBy: [{ amountCents: "desc" }, { placedAt: "asc" }],
      select: { auctionId: true, amountCents: true },
    }),
    prisma.bid.findMany({
      where: {
        auctionId: { in: auctionIds },
        memberId: input.memberId,
        status: "active",
      },
      select: { id: true, auctionId: true },
    }),
  ]);

  const highByAuctionId = new Map<string, number>();
  for (const row of highBids) {
    if (!highByAuctionId.has(row.auctionId)) {
      highByAuctionId.set(row.auctionId, row.amountCents);
    }
  }
  const memberBidRefByAuctionId = new Map(
    memberBids.map((b) => [b.auctionId, b.id] as const),
  );

  for (const auction of openAuctions) {
    const summary = buildProductDetailOpenAuction({
      auctionId: auction.id,
      endsAt: auction.endsAt,
      reserveCents: auction.reserveCents,
      currentHighCents: highByAuctionId.get(auction.id) ?? null,
      incrementCents,
      memberBidRef: memberBidRefByAuctionId.get(auction.id) ?? null,
      now: input.now,
    });
    if (summary) {
      result.set(auction.batchId, summary);
    }
  }

  return result;
}

export function formatSizeLine(
  sizeValue: string,
  sizeUnit: string,
  sizeUnitNote: string | null,
): string {
  if (sizeUnit === "other" && sizeUnitNote) {
    return `${sizeValue} ${sizeUnitNote}`;
  }
  const unit = sizeUnit.replace(/_/g, " ");
  return `${sizeValue} ${unit}`;
}

export function formatPrice(priceCents: number | null): string | null {
  if (priceCents === null) return null;
  return `$${(priceCents / 100).toFixed(2)}`;
}
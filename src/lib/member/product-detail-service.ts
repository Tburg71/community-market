import type { BatchStatus } from "@prisma/client";

import { isBatchAcceptingOrders } from "@/lib/batch/order-acceptance";
import { memberListableBatchWhere } from "@/lib/batch/producer-batch-retention";
import { isBatchCloseDue } from "@/lib/batch/transitions";
import { prisma } from "@/lib/db";
import { serializeDeliveryConfig } from "@/lib/delivery-config/serialize";
import {
  buildBrowseCatalogItem,
  pickupWindowStart,
} from "@/lib/member/browse-catalog";
import { batchIdsWithActiveBids } from "@/lib/order/batch-active-bid-flags";
import { productDetailDeliveryLines } from "@/lib/member/delivery-eligibility";

const DETAIL_BATCH_STATUSES: BatchStatus[] = ["open", "scheduled"];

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
  soldOut: boolean;
  orderingClosed: boolean;
  acceptingOrders: boolean;
  closeAt: string;
  hasActiveBid: boolean;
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
  subscribed: boolean;
  producerSkills: string[];
  producerTagline: string | null;
};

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
  const [person, product, subscription] = await Promise.all([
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
            ...memberListableBatchWhere,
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
    },
  });
  if (!producer) return null;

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
  const catalogItem = buildBrowseCatalogItem({
    product,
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

  const activeBidBatchIds = await batchIdsWithActiveBids(
    product.batches.map((b) => b.id),
  );

  const detailNow = new Date();

  const batches: ProductDetailBatch[] = product.batches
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
      const soldOut =
        acceptingOrders &&
        batch.mode === "batch" &&
        (batch.availableQuantity ?? 0) <= 0;
      return {
        id: batch.id,
        status: batch.status,
        mode: batch.mode,
        availableQuantity: batch.availableQuantity,
        pickupStart: start?.toISOString() ?? null,
        pickupEnd: end?.toISOString() ?? null,
        pickupLabel: start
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
        soldOut,
        orderingClosed,
        acceptingOrders,
        closeAt: batch.closeAt.toISOString(),
        hasActiveBid: activeBidBatchIds.has(batch.id),
      };
    })
    .sort((a, b) => {
      const ta = a.pickupStart ? new Date(a.pickupStart).getTime() : Infinity;
      const tb = b.pickupStart ? new Date(b.pickupStart).getTime() : Infinity;
      return ta - tb;
    });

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
    subscribed: Boolean(subscription),
    producerSkills: skills.map((s) => s.skill),
    producerTagline: producer.producerProfile?.tagline ?? null,
  };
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
import type { Batch, Product, ProductChannel, ProductMedia } from "@prisma/client";

import {
  resolveEffectiveProductDelivery,
  type EffectiveProductDelivery,
} from "@/lib/delivery-config/inheritance";
import type { DeliveryConfigDto } from "@/lib/delivery-config/serialize";
import {
  browseDeliveryLabel,
  type BrowseDeliveryLabel,
} from "@/lib/member/delivery-eligibility";
import { resolveReadyImageUrl } from "@/lib/media/image-variant-urls";

export type PickupWindowJson = {
  start_ts?: string;
  end_ts?: string;
};

export function sortBatchesByPickup<
  T extends { effectivePickupWindow: unknown },
>(batches: T[]): T[] {
  return [...batches].sort((a, b) => {
    const ta = pickupWindowStart(a.effectivePickupWindow)?.getTime() ?? Infinity;
    const tb = pickupWindowStart(b.effectivePickupWindow)?.getTime() ?? Infinity;
    return ta - tb;
  });
}

export function pickupWindowStart(
  effectivePickupWindow: unknown,
): Date | null {
  if (
    typeof effectivePickupWindow === "object" &&
    effectivePickupWindow !== null &&
    "start_ts" in effectivePickupWindow &&
    typeof (effectivePickupWindow as PickupWindowJson).start_ts === "string"
  ) {
    const d = new Date((effectivePickupWindow as PickupWindowJson).start_ts!);
    return Number.isNaN(d.getTime()) ? null : d;
  }
  return null;
}

export function formatAvailabilityDate(date: Date): string {
  return new Intl.DateTimeFormat("en-US", {
    weekday: "short",
    month: "short",
    day: "numeric",
  }).format(date);
}

export function isMtoOfferingBatch(
  batch: Pick<Batch, "mode" | "sourceOfferingBatchId">,
): boolean {
  return batch.mode === "made_to_order" && batch.sourceOfferingBatchId == null;
}

export function browseCardAvailabilitySuffix(
  batches: Pick<
    Batch,
    "status" | "mode" | "sourceOfferingBatchId" | "effectivePickupWindow"
  >[],
): string {
  const listable = batches.filter(
    (b) => b.status === "open" || b.status === "scheduled",
  );
  const datedCount = listable.filter(
    (b) => pickupWindowStart(b.effectivePickupWindow) != null,
  ).length;
  if (datedCount > 1) {
    return ` · ${datedCount} dates`;
  }
  const mtoOfferingCount = listable.filter((b) => isMtoOfferingBatch(b)).length;
  if (mtoOfferingCount > 1) {
    return ` · ${mtoOfferingCount} locations`;
  }
  return "";
}

export type AvailabilitySummary =
  | { kind: "available"; label: string; soonestPickupAt: string | null }
  | { kind: "sold_out"; label: string; soonestPickupAt: string | null }
  | { kind: "no_batches"; label: string; soonestPickupAt: null };

export type BrowseAvailabilityBatch = Pick<
  Batch,
  | "status"
  | "availableQuantity"
  | "mode"
  | "effectivePickupWindow"
  | "sourceOfferingBatchId"
> & {
  /** When true, treat like MTO for date labeling (no fixed pickup window). */
  memberPicksHandoffDate?: boolean;
};

export function summarizeAvailability(
  batches: BrowseAvailabilityBatch[],
): AvailabilitySummary {
  const relevant = batches
    .filter((b) => b.status === "open" || b.status === "scheduled")
    .map((b) => ({
      batch: b,
      pickupAt: pickupWindowStart(b.effectivePickupWindow),
    }))
    .sort((a, b) => {
      const ta = a.pickupAt?.getTime() ?? Number.MAX_SAFE_INTEGER;
      const tb = b.pickupAt?.getTime() ?? Number.MAX_SAFE_INTEGER;
      return ta - tb;
    });

  const openBatches = relevant.filter((r) => r.batch.status === "open");
  if (openBatches.length === 0) {
    if (relevant.length === 0) {
      return { kind: "no_batches", label: "No batches open", soonestPickupAt: null };
    }
    const first = relevant[0];
    const label = first.pickupAt
      ? `Opens ${formatAvailabilityDate(first.pickupAt)}`
      : "Scheduled";
    return {
      kind: "available",
      label,
      soonestPickupAt: first.pickupAt?.toISOString() ?? null,
    };
  }

  const withStock = openBatches.filter((r) => {
    if (r.batch.mode === "made_to_order") return true;
    return (r.batch.availableQuantity ?? 0) > 0;
  });

  const soonest = withStock[0] ?? openBatches[0];
  const soonestAt = soonest.pickupAt?.toISOString() ?? null;

  if (withStock.length === 0) {
    return {
      kind: "sold_out",
      label: "Sold out",
      soonestPickupAt: soonestAt,
    };
  }

  const dateLabel = soonest.pickupAt
    ? formatAvailabilityDate(soonest.pickupAt)
    : isMtoOfferingBatch(soonest.batch) || soonest.batch.memberPicksHandoffDate
      ? "now"
      : "Soon";
  return {
    kind: "available",
    label: `Available ${dateLabel}`,
    soonestPickupAt: soonestAt,
  };
}

export function readBuyNowPriceCents(channels: ProductChannel[]): number | null {
  const buyNow = channels.find((c) => c.channel === "buy_now");
  if (!buyNow?.enabled) return null;
  const config = buyNow.config as { price_cents?: number };
  return typeof config.price_cents === "number" ? config.price_cents : null;
}

export type BrowseCatalogItem = {
  id: string;
  name: string;
  description: string | null;
  grouping: Product["grouping"];
  sizeValue: string;
  sizeUnit: Product["sizeUnit"];
  sizeUnitNote: string | null;
  priceCents: number | null;
  acceptTrade: boolean;
  createdAt: string;
  orderCount: number;
  thumbnailUrl: string | null;
  availability: AvailabilitySummary;
  delivery: BrowseDeliveryLabel;
  effectiveDelivery: EffectiveProductDelivery;
  availabilitySuffix: string;
  producer: {
    id: string;
    displayName: string;
    trustBadgeTier: string;
    slug: string | null;
    logoUrl: string | null;
    city: string | null;
    postalCode: string | null;
  };
};

type BrowseCapacityPool = {
  availableQuantity: number | null;
  memberPicksHandoffDate: boolean;
};

export function buildBrowseCatalogItem(input: {
  product: Product & {
    channels: ProductChannel[];
    media: ProductMedia[];
    batches: (Batch & {
      pickupLocation?: { city: string; postalCode: string };
    })[];
  };
  capacityPoolsByCreationEventId?: Map<string, BrowseCapacityPool>;
  producer: {
    id: string;
    displayName: string;
    trustBadgeTier: string;
    producerProfile: {
      slug: string;
      logoMediaUpload: {
        processedUrl: string | null;
        sourceUrl: string;
      } | null;
    } | null;
    producerDeliveryConfig: DeliveryConfigDto | null;
  };
  pickupCityZip: { city: string | null; postalCode: string | null };
  orderCount: number;
  memberPostalCode: string | null;
}): BrowseCatalogItem {
  const deliveryConfig: DeliveryConfigDto = input.producer.producerDeliveryConfig ?? {
    deliveryAvailableDefault: false,
    deliveryRadiusZips: null,
    deliveryFeeCents: null,
  };
  const effective = resolveEffectiveProductDelivery(
    input.product,
    deliveryConfig,
  );
  const delivery = browseDeliveryLabel(effective, input.memberPostalCode);
  const thumbnail =
    input.product.media.find((m) => m.kind === "image") ??
    input.product.media[0] ??
    null;
  const sortedBatches = sortBatchesByPickup(input.product.batches);
  const availabilitySuffix = browseCardAvailabilitySuffix(sortedBatches);
  const firstBatchLocation = sortedBatches[0]?.pickupLocation ?? null;
  const batchesForAvailability: BrowseAvailabilityBatch[] = sortedBatches.map(
    (batch) => {
      const pool = input.capacityPoolsByCreationEventId?.get(
        batch.creationEventId,
      );
      return {
        status: batch.status,
        availableQuantity:
          pool?.availableQuantity ?? batch.availableQuantity,
        mode: batch.mode,
        effectivePickupWindow: batch.effectivePickupWindow,
        sourceOfferingBatchId: batch.sourceOfferingBatchId,
        memberPicksHandoffDate: pool?.memberPicksHandoffDate || undefined,
      };
    },
  );

  return {
    id: input.product.id,
    name: input.product.name,
    description: input.product.description,
    grouping: input.product.grouping,
    sizeValue: input.product.sizeValue.toString(),
    sizeUnit: input.product.sizeUnit,
    sizeUnitNote: input.product.sizeUnitNote,
    priceCents: readBuyNowPriceCents(input.product.channels),
    acceptTrade:
      input.product.channels.find((c) => c.channel === "trade")?.enabled ??
      false,
    createdAt: input.product.createdAt.toISOString(),
    orderCount: input.orderCount,
    thumbnailUrl: thumbnail?.url ?? null,
    availability: summarizeAvailability(batchesForAvailability),
    delivery,
    effectiveDelivery: effective,
    availabilitySuffix,
    producer: {
      id: input.producer.id,
      displayName: input.producer.displayName,
      trustBadgeTier: input.producer.trustBadgeTier,
      slug: input.producer.producerProfile?.slug ?? null,
      logoUrl: resolveReadyImageUrl(
        input.producer.producerProfile?.logoMediaUpload ?? null,
        "thumb",
      ),
      city: firstBatchLocation?.city ?? input.pickupCityZip.city,
      postalCode: firstBatchLocation?.postalCode ?? input.pickupCityZip.postalCode,
    },
  };
}
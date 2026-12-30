import type {
  Product,
  ProductChannel,
  ProductMedia,
} from "@prisma/client";
import { Prisma } from "@prisma/client";

export type ProductDto = {
  id: string;
  name: string;
  description: string | null;
  grouping: Product["grouping"];
  foodFulfillmentKind: Product["foodFulfillmentKind"];
  sizeValue: string;
  sizeUnit: Product["sizeUnit"];
  sizeUnitNote: string | null;
  defaultBatchQuantity: number | null;
  deliveryAvailable: boolean;
  deliveryRadiusZipsOverride: string[] | null;
  deliveryFeeCentsOverride: number | null;
  status: Product["status"];
  createdAt: string;
  channels: {
    buyNow: { enabled: boolean; priceCents: number | null };
    trade: { enabled: boolean };
    auction: { enabled: boolean };
  };
  media: Array<{
    id: string;
    kind: ProductMedia["kind"];
    url: string;
    posterUrl: string | null;
    position: number;
  }>;
  mediaUploadIds: string[];
  batchCount: number;
  activeBatchCount: number;
};

function readPriceCents(
  channels: ProductChannel[],
): number | null {
  const buyNow = channels.find((c) => c.channel === "buy_now");
  if (!buyNow?.enabled) return null;
  const config = buyNow.config as { price_cents?: number };
  return typeof config.price_cents === "number" ? config.price_cents : null;
}

export function serializeProduct(
  product: Product & {
    channels: ProductChannel[];
    media: ProductMedia[];
    mediaUploads?: Array<{ id: string }>;
  },
  counts: { batchCount: number; activeBatchCount: number },
): ProductDto {
  const trade = channelsFind(product.channels, "trade");
  const auction = channelsFind(product.channels, "auction");
  const zips = product.deliveryRadiusZipsOverride;
  return {
    id: product.id,
    name: product.name,
    description: product.description,
    grouping: product.grouping,
    foodFulfillmentKind: product.foodFulfillmentKind,
    sizeValue: product.sizeValue.toString(),
    sizeUnit: product.sizeUnit,
    sizeUnitNote: product.sizeUnitNote,
    defaultBatchQuantity: product.defaultBatchQuantity,
    deliveryAvailable: product.deliveryAvailable,
    deliveryRadiusZipsOverride: Array.isArray(zips)
      ? (zips as string[])
      : zips === null
        ? null
        : null,
    deliveryFeeCentsOverride: product.deliveryFeeCentsOverride,
    status: product.status,
    createdAt: product.createdAt.toISOString(),
    channels: {
      buyNow: {
        enabled: channelsFind(product.channels, "buy_now")?.enabled ?? false,
        priceCents: readPriceCents(product.channels),
      },
      trade: { enabled: trade?.enabled ?? false },
      auction: { enabled: auction?.enabled ?? false },
    },
    media: product.media
      .slice()
      .sort((a, b) => a.position - b.position)
      .map((m) => ({
        id: m.id,
        kind: m.kind,
        url: m.url,
        posterUrl: m.posterUrl,
        position: m.position,
      })),
    mediaUploadIds: (product.mediaUploads ?? []).map((u) => u.id),
    batchCount: counts.batchCount,
    activeBatchCount: counts.activeBatchCount,
  };
}

function channelsFind(
  channels: ProductChannel[],
  kind: ProductChannel["channel"],
) {
  return channels.find((c) => c.channel === kind);
}

export function decimalFromSize(value: number): Prisma.Decimal {
  if (!Number.isFinite(value) || value <= 0) {
    throw Object.assign(new Error("Size must be greater than zero"), {
      status: 422,
    });
  }
  return new Prisma.Decimal(value);
}
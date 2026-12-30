import { Prisma, type MediaUploadKind, type ProductStatus } from "@prisma/client";

import { getDeliveryDefaultsForNewProduct } from "@/lib/delivery-config/service";
import { prisma } from "@/lib/db";
import { syncProductMediaFromUploads } from "@/lib/media/attach-product-media";
import { replaceProductChannels } from "@/lib/product/channels";
import { foodFulfillmentKindForGrouping } from "@/lib/product/food-fulfillment-kind";
import type { ProductCreateBody, ProductPatchBody } from "@/lib/product/product-validation";
import { validateProductPublishable } from "@/lib/product/product-validation";
import { decimalFromSize, serializeProduct } from "@/lib/product/serialize";
import { isProductDeleteBlockingStatus } from "@/lib/product/active-batches";
import { assertCanAddActiveProduct } from "@/lib/producer/capacity-limits";

const productInclude = {
  channels: true,
  media: true,
  mediaUploads: {
    where: {
      status: "ready" as const,
      kind: { in: ["image", "video"] satisfies MediaUploadKind[] },
    },
    orderBy: { createdAt: "asc" as const },
  },
};

async function getBatchCounts(productIds: string[]) {
  const batches = await prisma.batch.groupBy({
    by: ["productId", "status"],
    where: { productId: { in: productIds }, archivedAt: null },
    _count: { _all: true },
  });
  const map = new Map<string, { batchCount: number; activeBatchCount: number }>();
  for (const id of productIds) {
    map.set(id, { batchCount: 0, activeBatchCount: 0 });
  }
  for (const row of batches) {
    const entry = map.get(row.productId) ?? { batchCount: 0, activeBatchCount: 0 };
    entry.batchCount += row._count._all;
    if (isProductDeleteBlockingStatus(row.status)) {
      entry.activeBatchCount += row._count._all;
    }
    map.set(row.productId, entry);
  }
  return map;
}

export async function listProducerProducts(producerId: string) {
  const products = await prisma.product.findMany({
    where: { producerId },
    include: productInclude,
    orderBy: { createdAt: "desc" },
  });
  const counts = await getBatchCounts(products.map((p) => p.id));
  return products.map((p) =>
    serializeProduct(p, counts.get(p.id) ?? { batchCount: 0, activeBatchCount: 0 }),
  );
}

export async function getProducerProduct(producerId: string, productId: string) {
  const product = await prisma.product.findFirst({
    where: { id: productId, producerId },
    include: productInclude,
  });
  if (!product) return null;
  const counts = await getBatchCounts([product.id]);
  return serializeProduct(
    product,
    counts.get(product.id) ?? { batchCount: 0, activeBatchCount: 0 },
  );
}

export async function createProduct(
  producerId: string,
  body: ProductCreateBody,
) {
  const deliveryDefaults = await getDeliveryDefaultsForNewProduct(producerId);
  const deliveryAvailable =
    body.deliveryAvailable ?? deliveryDefaults.deliveryAvailable;
  const zipsOverride =
    body.deliveryRadiusZipsOverride === undefined
      ? deliveryDefaults.deliveryRadiusZipsOverride
      : body.deliveryRadiusZipsOverride;
  const feeOverride =
    body.deliveryFeeCentsOverride === undefined
      ? deliveryDefaults.deliveryFeeCentsOverride
      : body.deliveryFeeCentsOverride;

  const status: ProductStatus =
    body.publish ? "active"
    : body.initialStatus === "paused" ? "paused"
    : "draft";

  const kindCheck = foodFulfillmentKindForGrouping({
    grouping: body.grouping,
    foodFulfillmentKind: body.foodFulfillmentKind,
  });
  if (!kindCheck.ok) {
    throw Object.assign(new Error(kindCheck.error), { status: 422 });
  }

  if (body.publish) {
    await assertCanAddActiveProduct(producerId);
    const publishCheck = validateProductPublishable({
      priceCents: body.priceCents ?? null,
      acceptTrade: body.acceptTrade,
      auctionEnabled: body.auctionEnabled,
      sizeUnit: body.sizeUnit,
      sizeUnitNote: body.sizeUnitNote ?? null,
    });
    if (!publishCheck.ok) {
      throw Object.assign(new Error(publishCheck.error), { status: 422 });
    }
  }

  return prisma.$transaction(async (tx) => {
    const created = await tx.product.create({
      data: {
        producerId,
        name: body.name,
        description: body.description ?? null,
        grouping: body.grouping,
        foodFulfillmentKind: kindCheck.value,
        sizeValue: decimalFromSize(body.sizeValue),
        sizeUnit: body.sizeUnit,
        sizeUnitNote: body.sizeUnitNote ?? null,
        defaultBatchQuantity: body.defaultBatchQuantity ?? null,
        deliveryAvailable,
        deliveryRadiusZipsOverride:
          zipsOverride === null ? Prisma.DbNull : zipsOverride,
        deliveryFeeCentsOverride: feeOverride,
        status,
      },
    });

    await replaceProductChannels(tx, created.id, {
      priceCents: body.priceCents,
      acceptTrade: body.acceptTrade,
      auctionEnabled: body.auctionEnabled,
    });

    const uploadIds = body.mediaUploadIds ?? [];
    if (uploadIds.length > 0) {
      const mediaResult = await syncProductMediaFromUploads(
        tx,
        created.id,
        producerId,
        uploadIds,
      );
      if (!mediaResult.ok) {
        throw Object.assign(new Error(mediaResult.error), {
          status: mediaResult.status,
        });
      }
    }

    const full = await tx.product.findUniqueOrThrow({
      where: { id: created.id },
      include: productInclude,
    });
    return serializeProduct(full, { batchCount: 0, activeBatchCount: 0 });
  });
}

export async function patchProduct(
  producerId: string,
  productId: string,
  body: ProductPatchBody,
) {
  return prisma.$transaction(async (tx) => {
    const existing = await tx.product.findFirst({
      where: { id: productId, producerId },
      include: { channels: true },
    });
    if (!existing) return null;

    const priorStatus = existing.status;
    const publishing = body.publish === true;
    const mergedGrouping = body.grouping ?? existing.grouping;
    const mergedKindInput =
      body.foodFulfillmentKind !== undefined
        ? body.foodFulfillmentKind
        : existing.foodFulfillmentKind;
    const kindCheck = foodFulfillmentKindForGrouping({
      grouping: mergedGrouping,
      foodFulfillmentKind: mergedKindInput,
    });
    if (!kindCheck.ok) {
      throw Object.assign(new Error(kindCheck.error), { status: 422 });
    }

    if (publishing) {
      await assertCanAddActiveProduct(producerId);
      if (priorStatus !== "draft") {
        throw Object.assign(
          new Error("Only draft products can be published from this action"),
          { status: 409 },
        );
      }
      const mergedPrice =
        body.priceCents !== undefined
          ? body.priceCents
          : readExistingPrice(existing.channels);
      const mergedTrade =
        body.acceptTrade ??
        (existing.channels.find((c) => c.channel === "trade")?.enabled ??
          false);
      const mergedAuction =
        body.auctionEnabled ??
        (existing.channels.find((c) => c.channel === "auction")?.enabled ??
          false);
      const mergedSizeUnit = body.sizeUnit ?? existing.sizeUnit;
      const mergedSizeNote =
        body.sizeUnitNote !== undefined
          ? body.sizeUnitNote
          : existing.sizeUnitNote;
      const publishCheck = validateProductPublishable({
        priceCents: mergedPrice,
        acceptTrade: mergedTrade,
        auctionEnabled: mergedAuction,
        sizeUnit: mergedSizeUnit,
        sizeUnitNote: mergedSizeNote,
      });
      if (!publishCheck.ok) {
        throw Object.assign(new Error(publishCheck.error), { status: 422 });
      }
    }

    const data: Prisma.ProductUpdateInput = {};
    if (body.name !== undefined) data.name = body.name;
    if (body.description !== undefined) data.description = body.description;
    if (body.grouping !== undefined) data.grouping = body.grouping;
    if (
      body.foodFulfillmentKind !== undefined ||
      body.grouping !== undefined
    ) {
      data.foodFulfillmentKind = kindCheck.value;
    }
    if (body.sizeValue !== undefined) {
      data.sizeValue = decimalFromSize(body.sizeValue);
    }
    if (body.sizeUnit !== undefined) data.sizeUnit = body.sizeUnit;
    if (body.sizeUnitNote !== undefined) {
      data.sizeUnitNote = body.sizeUnitNote;
    }
    if (body.defaultBatchQuantity !== undefined) {
      data.defaultBatchQuantity = body.defaultBatchQuantity;
    }
    if (body.deliveryAvailable !== undefined) {
      data.deliveryAvailable = body.deliveryAvailable;
    }
    if (body.deliveryRadiusZipsOverride !== undefined) {
      data.deliveryRadiusZipsOverride =
        body.deliveryRadiusZipsOverride === null
          ? Prisma.DbNull
          : body.deliveryRadiusZipsOverride;
    }
    if (body.deliveryFeeCentsOverride !== undefined) {
      data.deliveryFeeCentsOverride = body.deliveryFeeCentsOverride;
    }
    if (publishing) {
      data.status = "active";
    } else if (body.status !== undefined) {
      if (body.status === "paused" && priorStatus === "draft") {
        throw Object.assign(
          new Error("Publish the product before pausing"),
          { status: 422 },
        );
      }
      if (body.status === "active" && priorStatus !== "active") {
        await assertCanAddActiveProduct(producerId);
      }
      data.status = body.status;
      if (body.status === "paused") {
        await tx.batch.updateMany({
          where: {
            productId,
            status: { in: ["scheduled", "open", "closed", "ready"] },
          },
          data: { paused: true },
        });
      } else if (body.status === "active") {
        await tx.batch.updateMany({
          where: {
            productId,
            status: { in: ["scheduled", "open", "closed", "ready"] },
          },
          data: { paused: false },
        });
      }
    }

    await tx.product.update({ where: { id: productId }, data });

    const channelTouched =
      body.priceCents !== undefined ||
      body.acceptTrade !== undefined ||
      body.auctionEnabled !== undefined;
    if (channelTouched) {
      const current = {
        priceCents:
          body.priceCents !== undefined
            ? body.priceCents
            : (readExistingPrice(existing.channels) ?? null),
        acceptTrade:
          body.acceptTrade ??
          (existing.channels.find((c) => c.channel === "trade")?.enabled ??
            false),
        auctionEnabled:
          body.auctionEnabled ??
          (existing.channels.find((c) => c.channel === "auction")?.enabled ??
            false),
      };
      if (priorStatus !== "draft" && !publishing) {
        const channelCheck = validateProductPublishable({
          priceCents: current.priceCents,
          acceptTrade: current.acceptTrade,
          auctionEnabled: current.auctionEnabled,
          sizeUnit: body.sizeUnit ?? existing.sizeUnit,
          sizeUnitNote:
            body.sizeUnitNote !== undefined
              ? body.sizeUnitNote
              : existing.sizeUnitNote,
        });
        if (!channelCheck.ok) {
          throw Object.assign(new Error(channelCheck.error), { status: 422 });
        }
      }
      await replaceProductChannels(tx, productId, current);
    }

    if (body.mediaUploadIds !== undefined) {
      const mediaResult = await syncProductMediaFromUploads(
        tx,
        productId,
        producerId,
        body.mediaUploadIds,
      );
      if (!mediaResult.ok) {
        throw Object.assign(new Error(mediaResult.error), {
          status: mediaResult.status,
        });
      }
    }

    const full = await tx.product.findUniqueOrThrow({
      where: { id: productId },
      include: productInclude,
    });
    const counts = await getBatchCounts([productId]);
    const dto = serializeProduct(
      full,
      counts.get(productId) ?? { batchCount: 0, activeBatchCount: 0 },
    );
    return dto;
  });
}

function readExistingPrice(
  channels: Array<{ channel: string; enabled: boolean; config: unknown }>,
): number | null {
  const buyNow = channels.find((c) => c.channel === "buy_now");
  if (!buyNow?.enabled) return null;
  const config = buyNow.config as { price_cents?: number };
  return typeof config.price_cents === "number" ? config.price_cents : null;
}

const COPY_SUFFIX = " (copy)";
const PRODUCT_NAME_MAX = 120;

export function duplicateProductName(sourceName: string): string {
  const base = sourceName.trimEnd();
  const withSuffix = `${base}${COPY_SUFFIX}`;
  if (withSuffix.length <= PRODUCT_NAME_MAX) return withSuffix;
  const allowedBase = PRODUCT_NAME_MAX - COPY_SUFFIX.length;
  return `${base.slice(0, Math.max(1, allowedBase)).trimEnd()}${COPY_SUFFIX}`;
}

export async function duplicateProduct(producerId: string, sourceProductId: string) {
  return prisma.$transaction(async (tx) => {
    const source = await tx.product.findFirst({
      where: { id: sourceProductId, producerId },
      include: { channels: true },
    });
    if (!source) return null;

    const priceCents = readExistingPrice(source.channels);
    const acceptTrade =
      source.channels.find((c) => c.channel === "trade")?.enabled ?? false;
    const auctionEnabled =
      source.channels.find((c) => c.channel === "auction")?.enabled ?? false;

    const created = await tx.product.create({
      data: {
        producerId,
        name: duplicateProductName(source.name),
        description: source.description,
        grouping: source.grouping,
        foodFulfillmentKind: source.foodFulfillmentKind,
        sizeValue: source.sizeValue,
        sizeUnit: source.sizeUnit,
        sizeUnitNote: source.sizeUnitNote,
        defaultBatchQuantity: source.defaultBatchQuantity,
        deliveryAvailable: source.deliveryAvailable,
        deliveryRadiusZipsOverride:
          source.deliveryRadiusZipsOverride === null
            ? Prisma.DbNull
            : source.deliveryRadiusZipsOverride,
        deliveryFeeCentsOverride: source.deliveryFeeCentsOverride,
        status: "draft",
      },
    });

    await replaceProductChannels(tx, created.id, {
      priceCents,
      acceptTrade,
      auctionEnabled,
    });

    const full = await tx.product.findUniqueOrThrow({
      where: { id: created.id },
      include: productInclude,
    });
    return serializeProduct(full, { batchCount: 0, activeBatchCount: 0 });
  });
}

export async function deleteProduct(producerId: string, productId: string) {
  const product = await prisma.product.findFirst({
    where: { id: productId, producerId },
  });
  if (!product) return { ok: false as const, status: 404 as const };

  const active = await prisma.batch.count({
    where: {
      productId,
      status: { in: ["scheduled", "open", "closed", "ready"] },
    },
  });
  if (active > 0) {
    return {
      ok: false as const,
      status: 409 as const,
      error: "Cancel active batches before deleting this product",
    };
  }

  await prisma.product.delete({ where: { id: productId } });
  return { ok: true as const };
}
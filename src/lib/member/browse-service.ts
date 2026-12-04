import type { BatchStatus } from "@prisma/client";

import { prisma } from "@/lib/db";
import { serializeDeliveryConfig } from "@/lib/delivery-config/serialize";
import { memberListableBatchWhere } from "@/lib/batch/producer-batch-retention";
import { buildBrowseCatalogItem, type BrowseCatalogItem } from "@/lib/member/browse-catalog";
import {
  resolveBrowseGroupingFilter,
  resolveBrowseSortOption,
} from "@/lib/member/browse-preferences";

const LISTABLE_BATCH_STATUSES: BatchStatus[] = ["open", "scheduled"];

export async function loadMemberBrowseCatalog(
  memberId: string,
): Promise<{
  member: {
    postalCode: string | null;
    browseGroupingFilter: ReturnType<typeof resolveBrowseGroupingFilter>;
    browseSortOption: ReturnType<typeof resolveBrowseSortOption>;
  };
  products: BrowseCatalogItem[];
}> {
  const [person, products, orderCounts] = await Promise.all([
    prisma.person.findUnique({
      where: { id: memberId },
      select: {
        postalCode: true,
        browseGroupingFilter: true,
        browseSortOption: true,
      },
    }),
    prisma.product.findMany({
      where: { status: "active" },
      include: {
        channels: true,
        media: { orderBy: { position: "asc" } },
        batches: {
          where: {
            status: { in: LISTABLE_BATCH_STATUSES },
            paused: false,
            ...memberListableBatchWhere,
          },
          include: {
            pickupLocation: {
              select: { city: true, postalCode: true },
            },
          },
        },
      },
      orderBy: { createdAt: "desc" },
    }),
    prisma.orderItem.groupBy({
      by: ["productId"],
      where: {
        order: { status: { not: "cancelled" } },
      },
      _count: { _all: true },
    }),
  ]);

  if (!person) {
    throw new Error("Member not found");
  }

  const producerIds = [...new Set(products.map((p) => p.producerId))];
  const producers = await prisma.person.findMany({
    where: { id: { in: producerIds } },
    select: {
      id: true,
      displayName: true,
      trustBadgeTier: true,
      producerProfile: {
        select: {
          slug: true,
          logoMediaUpload: {
            select: { processedUrl: true, sourceUrl: true },
          },
        },
      },
      producerDeliveryConfig: true,
    },
  });
  const producerMap = new Map(producers.map((p) => [p.id, p]));
  const orderCountMap = new Map(
    orderCounts.map((row) => [row.productId, row._count._all]),
  );

  const catalog: BrowseCatalogItem[] = products.map((product) => {
    const producer = producerMap.get(product.producerId);
    if (!producer) {
      throw new Error(`Missing producer for product ${product.id}`);
    }
    const firstLocation = product.batches[0]?.pickupLocation;
    return buildBrowseCatalogItem({
      product,
      producer: {
        ...producer,
        producerDeliveryConfig: producer.producerDeliveryConfig
          ? serializeDeliveryConfig(producer.producerDeliveryConfig)
          : null,
      },
      pickupCityZip: {
        city: firstLocation?.city ?? null,
        postalCode: firstLocation?.postalCode ?? null,
      },
      orderCount: orderCountMap.get(product.id) ?? 0,
      memberPostalCode: person.postalCode,
    });
  });

  return {
    member: {
      postalCode: person.postalCode,
      browseGroupingFilter: resolveBrowseGroupingFilter(
        person.browseGroupingFilter,
      ),
      browseSortOption: resolveBrowseSortOption(person.browseSortOption),
    },
    products: catalog,
  };
}
import type { BatchStatus, Prisma } from "@prisma/client";

import { prisma } from "@/lib/db";
import { serializeDeliveryConfig } from "@/lib/delivery-config/serialize";
import { loadCapacityPoolsByCreationEventIds } from "@/lib/batch/capacity-pool";
import { memberBuyableBatchWhere } from "@/lib/batch/producer-batch-retention";
import { buildBrowseCatalogItem, type BrowseCatalogItem } from "@/lib/member/browse-catalog";
import {
  browseCatalogContinuation,
  type BrowseCatalogPagination,
  type BrowseCatalogPaginationResult,
  resolveBrowseCatalogLimit,
} from "@/lib/member/browse-pagination";
import {
  resolveBrowseGroupingFilter,
  resolveBrowseSortOption,
} from "@/lib/member/browse-preferences";

const LISTABLE_BATCH_STATUSES: BatchStatus[] = ["open", "scheduled"];

const productBrowseInclude = {
  channels: true,
  media: { orderBy: { position: "asc" as const } },
  batches: {
    where: {
      status: { in: LISTABLE_BATCH_STATUSES },
      paused: false,
      ...memberBuyableBatchWhere,
    },
    include: {
      pickupLocation: {
        select: { city: true, postalCode: true },
      },
    },
  },
} satisfies Prisma.ProductInclude;

export type MemberBrowseCatalogPayload = {
  member: {
    postalCode: string | null;
    browseGroupingFilter: ReturnType<typeof resolveBrowseGroupingFilter>;
    browseSortOption: ReturnType<typeof resolveBrowseSortOption>;
  };
  products: BrowseCatalogItem[];
  pagination: BrowseCatalogPaginationResult;
};

export async function loadMemberBrowseCatalog(
  memberId: string,
  pagination?: BrowseCatalogPagination,
): Promise<MemberBrowseCatalogPayload> {
  const limit = resolveBrowseCatalogLimit(pagination?.limit);
  const cursor = pagination?.cursor;

  const person = await prisma.person.findUnique({
    where: { id: memberId },
    select: {
      postalCode: true,
      browseGroupingFilter: true,
      browseSortOption: true,
    },
  });

  if (!person) {
    throw new Error("Member not found");
  }

  const productRows = await prisma.product.findMany({
    where: { status: "active" },
    include: productBrowseInclude,
    orderBy: [{ createdAt: "desc" }, { id: "desc" }],
    ...(cursor
      ? {
          cursor: { id: cursor },
          skip: 1,
        }
      : {}),
    take: limit + 1,
  });

  const { nextCursor, hasMore } = browseCatalogContinuation(
    productRows.map((p) => p.id),
    limit,
  );
  const pageRows = hasMore ? productRows.slice(0, limit) : productRows;
  const pageProductIds = pageRows.map((p) => p.id);

  const [orderCounts, producers] = await Promise.all([
    pageProductIds.length === 0
      ? Promise.resolve([])
      : prisma.orderItem.groupBy({
          by: ["productId"],
          where: {
            productId: { in: pageProductIds },
            order: { status: { not: "cancelled" } },
          },
          _count: { _all: true },
        }),
    (async () => {
      const producerIds = [...new Set(pageRows.map((p) => p.producerId))];
      if (producerIds.length === 0) {
        return [];
      }
      return prisma.person.findMany({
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
    })(),
  ]);

  const producerMap = new Map(producers.map((p) => [p.id, p]));
  const orderCountMap = new Map(
    orderCounts.map((row) => [row.productId, row._count._all]),
  );

  const creationEventIds = [
    ...new Set(
      pageRows.flatMap((product) =>
        product.batches.map((batch) => batch.creationEventId),
      ),
    ),
  ];
  const capacityPoolsByCreationEventId =
    await loadCapacityPoolsByCreationEventIds(creationEventIds);

  const products: BrowseCatalogItem[] = pageRows.map((product) => {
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
      capacityPoolsByCreationEventId,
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
    products,
    pagination: { nextCursor, hasMore },
  };
}
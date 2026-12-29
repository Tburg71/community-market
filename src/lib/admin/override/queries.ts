import type {
  AdminActionKind,
  AuctionStatus,
  BatchStatus,
  OrderStatus,
  Prisma,
  ProductGrouping,
  ProductStatus,
  QueueEntryStatus,
} from "@prisma/client";

import {
  clampAdminListLimit,
  nextCursorFromPage,
  type AdminCursorListResult,
} from "@/lib/admin/list-pagination";
import {
  formatAdminOrderProductSummary,
  totalOrderItemQuantity,
} from "@/lib/admin/override/admin-order-display";
import { prisma } from "@/lib/db";
import { formatOrderDisplayRef } from "@/lib/order/order-member-display";

export const ADMIN_ORDERS_LIST_DEFAULT_LIMIT = 50;
export const ADMIN_ORDERS_LIST_MAX_LIMIT = 100;

export const ADMIN_BATCHES_LIST_DEFAULT_LIMIT = 50;
export const ADMIN_BATCHES_LIST_MAX_LIMIT = 100;

export const ADMIN_AUCTIONS_LIST_DEFAULT_LIMIT = 50;
export const ADMIN_AUCTIONS_LIST_MAX_LIMIT = 100;

export const ADMIN_QUEUE_LIST_DEFAULT_LIMIT = 50;
export const ADMIN_QUEUE_LIST_MAX_LIMIT = 100;

export const ADMIN_AUDIT_LOG_DEFAULT_LIMIT = 100;
export const ADMIN_AUDIT_LOG_MAX_LIMIT = 200;

export const ADMIN_MEDIA_LIST_DEFAULT_LIMIT = 100;
export const ADMIN_MEDIA_LIST_MAX_LIMIT = 100;

export const ADMIN_PRODUCTS_LIST_DEFAULT_LIMIT = 50;
export const ADMIN_PRODUCTS_LIST_MAX_LIMIT = 100;

export type AdminOrderListRow = {
  ref: string;
  displayRef: string;
  status: OrderStatus;
  memberName: string;
  producerName: string;
  productSummary: string;
  quantity: number;
  fulfillmentMethod: string;
  buyerPostalCode: string | null;
  pickupAddressLine: string | null;
  requestedAt: Date;
};

export type AdminBatchListRow = {
  id: string;
  status: BatchStatus;
  paused: boolean;
  productName: string;
  producerName: string;
  producerId: string;
  availableQuantity: number | null;
  openAt: Date;
  closeAt: Date;
  orderCount: number;
  canCancel: boolean;
};

export type AdminAuctionListRow = {
  id: string;
  status: AuctionStatus;
  productName: string;
  producerName: string;
  batchId: string;
  quantity: number;
  currentHighCents: number | null;
  bidCount: number;
  endsAt: Date;
};

export type AdminQueueListRow = {
  id: string;
  status: QueueEntryStatus;
  memberName: string;
  productName: string;
  producerName: string;
  quantity: number;
  position: number;
  targetDate: Date | null;
  joinedAt: Date;
};

export type AdminKeywordAlertGroup = {
  keyword: string;
  memberCount: number;
  activeCount: number;
  pausedCount: number;
};

export type AdminProductListRow = {
  id: string;
  name: string;
  status: ProductStatus;
  grouping: ProductGrouping;
  producerId: string;
  producerName: string;
  thumbnailUrl: string | null;
  priceCents: number | null;
  activeBatchCount: number;
};

export type AdminProductProducerOption = {
  id: string;
  displayName: string;
};

export type AdminMediaProductRow = {
  id: string;
  kind: "image" | "video";
  url: string;
  posterUrl: string | null;
  productId: string;
  productName: string;
  producerName: string;
};

export type AdminPaymentQrRow = {
  id: string;
  personId: string;
  personName: string;
  platform: string;
  label: string | null;
  qrImageUrl: string;
};

export type AdminAuditLogRow = {
  id: string;
  adminName: string;
  action: AdminActionKind;
  targetEntityType: string;
  targetEntityId: string | null;
  targetPersonName: string | null;
  reason: string;
  createdAt: Date;
};

function pickupAddressFromSnapshot(snapshot: unknown): string | null {
  if (typeof snapshot !== "object" || snapshot === null) return null;
  const s = snapshot as {
    streetAddress?: string;
    city?: string;
    state?: string;
    postalCode?: string;
  };
  if (!s.streetAddress || !s.city || !s.state || !s.postalCode) return null;
  return `${s.streetAddress}, ${s.city}, ${s.state} ${s.postalCode}`;
}

export async function listAdminOrders(input?: {
  cursor?: string;
  limit?: number;
}): Promise<AdminCursorListResult<AdminOrderListRow>> {
  const limit = clampAdminListLimit(
    input?.limit,
    ADMIN_ORDERS_LIST_DEFAULT_LIMIT,
    ADMIN_ORDERS_LIST_MAX_LIMIT,
  );

  const [totalCount, orders] = await Promise.all([
    prisma.order.count(),
    prisma.order.findMany({
      orderBy: { requestedAt: "desc" },
      take: limit,
      ...(input?.cursor
        ? {
            skip: 1,
            cursor: { id: input.cursor },
          }
        : {}),
      include: {
        member: { select: { displayName: true, postalCode: true } },
        producer: { select: { displayName: true } },
        items: {
          include: { product: { select: { name: true } } },
        },
      },
    }),
  ]);

  const items = orders.map((order) => {
    const productName = order.items[0]?.product.name ?? "Order";
    const quantity = totalOrderItemQuantity(order.items);
    const pickupLine =
      order.fulfillmentMethod === "pickup" ?
        pickupAddressFromSnapshot(order.pickupLocationSnapshot)
      : null;

    return {
      ref: order.id,
      displayRef: formatOrderDisplayRef(order.id),
      status: order.status,
      memberName: order.member.displayName,
      producerName: order.producer.displayName,
      productSummary: formatAdminOrderProductSummary(productName, quantity),
      quantity,
      fulfillmentMethod: order.fulfillmentMethod,
      buyerPostalCode:
        order.fulfillmentMethod === "delivery" ? order.member.postalCode : null,
      pickupAddressLine: pickupLine,
      requestedAt: order.requestedAt,
    };
  });

  return {
    items,
    nextCursor: nextCursorFromPage(
      items.map((row) => ({ id: row.ref })),
      limit,
    ),
    totalCount,
  };
}

export function buildAdminBatchesListWhere(input: {
  status?: BatchStatus | "all";
  producerId?: string;
}): Prisma.BatchWhereInput {
  const statusFilter = input.status ?? "all";
  return {
    ...(statusFilter !== "all" ? { status: statusFilter } : {}),
    ...(input.producerId ? { product: { producerId: input.producerId } } : {}),
  };
}

export async function listAdminBatches(input?: {
  status?: BatchStatus | "all";
  producerId?: string;
  cursor?: string;
  limit?: number;
}): Promise<AdminCursorListResult<AdminBatchListRow>> {
  const limit = clampAdminListLimit(
    input?.limit,
    ADMIN_BATCHES_LIST_DEFAULT_LIMIT,
    ADMIN_BATCHES_LIST_MAX_LIMIT,
  );
  const where = buildAdminBatchesListWhere({
    status: input?.status,
    producerId: input?.producerId,
  });

  const [totalCount, batches] = await Promise.all([
    prisma.batch.count({ where }),
    prisma.batch.findMany({
      where,
      orderBy: { openAt: "desc" },
      take: limit,
      ...(input?.cursor
        ? {
            skip: 1,
            cursor: { id: input.cursor },
          }
        : {}),
      include: {
        product: {
          select: {
            name: true,
            producer: { select: { id: true, displayName: true } },
          },
        },
        _count: { select: { orders: true } },
      },
    }),
  ]);

  const items = batches.map((batch) => ({
    id: batch.id,
    status: batch.status,
    paused: batch.paused,
    productName: batch.product.name,
    producerName: batch.product.producer.displayName,
    producerId: batch.product.producer.id,
    availableQuantity: batch.availableQuantity,
    openAt: batch.openAt,
    closeAt: batch.closeAt,
    orderCount: batch._count.orders,
    canCancel: ["scheduled", "open", "closed", "ready"].includes(batch.status),
  }));

  return {
    items,
    nextCursor: nextCursorFromPage(items, limit),
    totalCount,
  };
}

export async function listAdminAuctions(input?: {
  cursor?: string;
  limit?: number;
}): Promise<AdminCursorListResult<AdminAuctionListRow>> {
  const limit = clampAdminListLimit(
    input?.limit,
    ADMIN_AUCTIONS_LIST_DEFAULT_LIMIT,
    ADMIN_AUCTIONS_LIST_MAX_LIMIT,
  );

  const [totalCount, auctions] = await Promise.all([
    prisma.auction.count(),
    prisma.auction.findMany({
      orderBy: { endsAt: "desc" },
      take: limit,
      ...(input?.cursor
        ? {
            skip: 1,
            cursor: { id: input.cursor },
          }
        : {}),
      include: {
        batch: {
          include: {
            product: {
              select: {
                name: true,
                producer: { select: { displayName: true } },
              },
            },
          },
        },
        bids: {
          where: { status: "active" },
          select: { amountCents: true },
          orderBy: { amountCents: "desc" },
          take: 1,
        },
        _count: { select: { bids: true } },
      },
    }),
  ]);

  const items = auctions.map((auction) => ({
    id: auction.id,
    status: auction.status,
    productName: auction.batch.product.name,
    producerName: auction.batch.product.producer.displayName,
    batchId: auction.batchId,
    quantity: auction.quantity,
    currentHighCents: auction.bids[0]?.amountCents ?? null,
    bidCount: auction._count.bids,
    endsAt: auction.endsAt,
  }));

  return {
    items,
    nextCursor: nextCursorFromPage(items, limit),
    totalCount,
  };
}

export async function listAdminQueueEntries(input?: {
  cursor?: string;
  limit?: number;
}): Promise<AdminCursorListResult<AdminQueueListRow>> {
  const limit = clampAdminListLimit(
    input?.limit,
    ADMIN_QUEUE_LIST_DEFAULT_LIMIT,
    ADMIN_QUEUE_LIST_MAX_LIMIT,
  );

  const [totalCount, entries] = await Promise.all([
    prisma.queueEntry.count(),
    prisma.queueEntry.findMany({
      orderBy: { joinedAt: "desc" },
      take: limit,
      ...(input?.cursor
        ? {
            skip: 1,
            cursor: { id: input.cursor },
          }
        : {}),
      include: {
        member: { select: { displayName: true } },
        product: {
          select: {
            name: true,
            producer: { select: { displayName: true } },
          },
        },
      },
    }),
  ]);

  const items = entries.map((entry) => ({
    id: entry.id,
    status: entry.status,
    memberName: entry.member.displayName,
    productName: entry.product.name,
    producerName: entry.product.producer.displayName,
    quantity: entry.quantity,
    position: entry.position,
    targetDate: entry.targetDate,
    joinedAt: entry.joinedAt,
  }));

  return {
    items,
    nextCursor: nextCursorFromPage(items, limit),
    totalCount,
  };
}

export async function listAdminKeywordAlertGroups(): Promise<
  AdminKeywordAlertGroup[]
> {
  const alerts = await prisma.keywordAlert.findMany({
    select: { keyword: true, status: true },
  });

  const byKeyword = new Map<string, { active: number; paused: number }>();
  for (const alert of alerts) {
    const key = alert.keyword.toLowerCase();
    const bucket = byKeyword.get(key) ?? { active: 0, paused: 0 };
    if (alert.status === "active") bucket.active += 1;
    else bucket.paused += 1;
    byKeyword.set(key, bucket);
  }

  return [...byKeyword.entries()]
    .map(([keyword, counts]) => ({
      keyword,
      memberCount: counts.active + counts.paused,
      activeCount: counts.active,
      pausedCount: counts.paused,
    }))
    .sort((a, b) => b.memberCount - a.memberCount);
}

function readBuyNowPriceCents(
  channels: Array<{ channel: string; enabled: boolean; config: unknown }>,
): number | null {
  const buyNow = channels.find((c) => c.channel === "buy_now");
  if (!buyNow?.enabled) return null;
  const config = buyNow.config as { price_cents?: number };
  return typeof config.price_cents === "number" ? config.price_cents : null;
}

function productListThumbnail(
  media: Array<{ kind: "image" | "video"; url: string; posterUrl: string | null; position: number }>,
): string | null {
  if (media.length === 0) return null;
  const sorted = [...media].sort((a, b) => a.position - b.position);
  const first = sorted[0];
  if (!first) return null;
  if (first.kind === "image") return first.url;
  return first.posterUrl ?? first.url;
}

export function buildAdminProductsListWhere(input: {
  producerId?: string;
  grouping?: ProductGrouping | "all";
  status?: ProductStatus | "all";
}): Prisma.ProductWhereInput {
  const groupingFilter = input.grouping ?? "all";
  const statusFilter = input.status ?? "all";
  return {
    ...(input.producerId ? { producerId: input.producerId } : {}),
    ...(groupingFilter !== "all" ? { grouping: groupingFilter } : {}),
    ...(statusFilter !== "all" ? { status: statusFilter } : {}),
  };
}

export async function listAdminProductProducerOptions(): Promise<
  AdminProductProducerOption[]
> {
  const producers = await prisma.person.findMany({
    where: { products: { some: {} } },
    select: { id: true, displayName: true },
    orderBy: { displayName: "asc" },
  });
  return producers;
}

export async function listAdminProducts(input?: {
  producerId?: string;
  grouping?: ProductGrouping | "all";
  status?: ProductStatus | "all";
  cursor?: string;
  limit?: number;
}): Promise<AdminCursorListResult<AdminProductListRow>> {
  const limit = clampAdminListLimit(
    input?.limit,
    ADMIN_PRODUCTS_LIST_DEFAULT_LIMIT,
    ADMIN_PRODUCTS_LIST_MAX_LIMIT,
  );
  const where = buildAdminProductsListWhere({
    producerId: input?.producerId,
    grouping: input?.grouping,
    status: input?.status,
  });

  const [totalCount, products] = await Promise.all([
    prisma.product.count({ where }),
    prisma.product.findMany({
      where,
      orderBy: { createdAt: "desc" },
      take: limit,
      ...(input?.cursor
        ? {
            skip: 1,
            cursor: { id: input.cursor },
          }
        : {}),
      include: {
        channels: true,
        media: { orderBy: { position: "asc" } },
        producer: { select: { id: true, displayName: true } },
        batches: {
          where: {
            archivedAt: null,
            status: { in: ["scheduled", "open", "closed", "ready"] },
          },
          select: { id: true },
        },
      },
    }),
  ]);

  const items = products.map((product) => ({
    id: product.id,
    name: product.name,
    status: product.status,
    grouping: product.grouping,
    producerId: product.producer.id,
    producerName: product.producer.displayName,
    thumbnailUrl: productListThumbnail(product.media),
    priceCents: readBuyNowPriceCents(product.channels),
    activeBatchCount: product.batches.length,
  }));

  return {
    items,
    nextCursor: nextCursorFromPage(items, limit),
    totalCount,
  };
}

export async function listAdminProductMedia(input?: {
  cursor?: string;
  limit?: number;
}): Promise<AdminCursorListResult<AdminMediaProductRow>> {
  const limit = clampAdminListLimit(
    input?.limit,
    ADMIN_MEDIA_LIST_DEFAULT_LIMIT,
    ADMIN_MEDIA_LIST_MAX_LIMIT,
  );

  const [totalCount, rows] = await Promise.all([
    prisma.productMedia.count(),
    prisma.productMedia.findMany({
      orderBy: { uploadedAt: "desc" },
      take: limit,
      ...(input?.cursor
        ? {
            skip: 1,
            cursor: { id: input.cursor },
          }
        : {}),
      include: {
        product: {
          select: {
            id: true,
            name: true,
            producer: { select: { displayName: true } },
          },
        },
      },
    }),
  ]);

  const items = rows.map((row) => ({
    id: row.id,
    kind: row.kind,
    url: row.url,
    posterUrl: row.posterUrl,
    productId: row.product.id,
    productName: row.product.name,
    producerName: row.product.producer.displayName,
  }));

  return {
    items,
    nextCursor: nextCursorFromPage(items, limit),
    totalCount,
  };
}

export async function listAdminPaymentQrs(input?: {
  cursor?: string;
  limit?: number;
}): Promise<AdminCursorListResult<AdminPaymentQrRow>> {
  const limit = clampAdminListLimit(
    input?.limit,
    ADMIN_MEDIA_LIST_DEFAULT_LIMIT,
    ADMIN_MEDIA_LIST_MAX_LIMIT,
  );
  const where = { status: "active" as const };

  const [totalCount, rows] = await Promise.all([
    prisma.paymentQR.count({ where }),
    prisma.paymentQR.findMany({
      where,
      orderBy: { createdAt: "desc" },
      take: limit,
      ...(input?.cursor
        ? {
            skip: 1,
            cursor: { id: input.cursor },
          }
        : {}),
      include: {
        person: { select: { id: true, displayName: true } },
      },
    }),
  ]);

  const items = rows.map((row) => ({
    id: row.id,
    personId: row.person.id,
    personName: row.person.displayName,
    platform: row.platform,
    label: row.label,
    qrImageUrl: row.qrImageUrl,
  }));

  return {
    items,
    nextCursor: nextCursorFromPage(items, limit),
    totalCount,
  };
}

export async function listActivePaymentQrsForPerson(
  personId: string,
): Promise<AdminPaymentQrRow[]> {
  const rows = await prisma.paymentQR.findMany({
    where: { personId, status: "active" },
    orderBy: { createdAt: "asc" },
    include: {
      person: { select: { id: true, displayName: true } },
    },
  });

  return rows.map((row) => ({
    id: row.id,
    personId: row.person.id,
    personName: row.person.displayName,
    platform: row.platform,
    label: row.label,
    qrImageUrl: row.qrImageUrl,
  }));
}

export function buildAdminAuditLogWhere(input: {
  action?: AdminActionKind;
  adminId?: string;
}): Prisma.AdminActionWhereInput {
  return {
    ...(input.action ? { action: input.action } : {}),
    ...(input.adminId ? { adminId: input.adminId } : {}),
  };
}

export async function listAdminAuditLog(input?: {
  action?: AdminActionKind;
  adminId?: string;
  cursor?: string;
  limit?: number;
}): Promise<AdminCursorListResult<AdminAuditLogRow>> {
  const limit = clampAdminListLimit(
    input?.limit,
    ADMIN_AUDIT_LOG_DEFAULT_LIMIT,
    ADMIN_AUDIT_LOG_MAX_LIMIT,
  );
  const where = buildAdminAuditLogWhere({
    action: input?.action,
    adminId: input?.adminId,
  });

  const [totalCount, rows] = await Promise.all([
    prisma.adminAction.count({ where }),
    prisma.adminAction.findMany({
      where,
      orderBy: { createdAt: "desc" },
      take: limit,
      ...(input?.cursor
        ? {
            skip: 1,
            cursor: { id: input.cursor },
          }
        : {}),
      include: {
        admin: { select: { displayName: true } },
        targetPerson: { select: { displayName: true } },
      },
    }),
  ]);

  const items = rows.map((row) => ({
    id: row.id,
    adminName: row.admin.displayName,
    action: row.action,
    targetEntityType: row.targetEntityType,
    targetEntityId: row.targetEntityId,
    targetPersonName: row.targetPerson?.displayName ?? null,
    reason: row.reason,
    createdAt: row.createdAt,
  }));

  return {
    items,
    nextCursor: nextCursorFromPage(items, limit),
    totalCount,
  };
}
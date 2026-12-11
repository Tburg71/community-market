import type {
  AdminActionKind,
  AuctionStatus,
  BatchStatus,
  OrderStatus,
  QueueEntryStatus,
} from "@prisma/client";

import {
  formatAdminOrderProductSummary,
  totalOrderItemQuantity,
} from "@/lib/admin/override/admin-order-display";
import { prisma } from "@/lib/db";
import { formatOrderDisplayRef } from "@/lib/order/order-member-display";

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

export async function listAdminOrders(limit = 50): Promise<AdminOrderListRow[]> {
  const orders = await prisma.order.findMany({
    orderBy: { requestedAt: "desc" },
    take: Math.min(limit, 100),
    include: {
      member: { select: { displayName: true, postalCode: true } },
      producer: { select: { displayName: true } },
      items: {
        include: { product: { select: { name: true } } },
      },
    },
  });

  return orders.map((order) => {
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
}

export async function listAdminBatches(input?: {
  status?: BatchStatus | "all";
  producerId?: string;
  limit?: number;
}): Promise<AdminBatchListRow[]> {
  const limit = Math.min(input?.limit ?? 50, 100);
  const statusFilter = input?.status ?? "all";

  const batches = await prisma.batch.findMany({
    where: {
      ...(statusFilter !== "all" ? { status: statusFilter } : {}),
      ...(input?.producerId ? { product: { producerId: input.producerId } } : {}),
    },
    orderBy: { openAt: "desc" },
    take: limit,
    include: {
      product: {
        select: {
          name: true,
          producer: { select: { id: true, displayName: true } },
        },
      },
      _count: { select: { orders: true } },
    },
  });

  return batches.map((batch) => ({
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
}

export async function listAdminAuctions(limit = 50): Promise<AdminAuctionListRow[]> {
  const auctions = await prisma.auction.findMany({
    orderBy: { endsAt: "desc" },
    take: Math.min(limit, 100),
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
  });

  return auctions.map((auction) => ({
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
}

export async function listAdminQueueEntries(
  limit = 50,
): Promise<AdminQueueListRow[]> {
  const entries = await prisma.queueEntry.findMany({
    orderBy: { joinedAt: "desc" },
    take: Math.min(limit, 100),
    include: {
      member: { select: { displayName: true } },
      product: {
        select: {
          name: true,
          producer: { select: { displayName: true } },
        },
      },
    },
  });

  return entries.map((entry) => ({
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

export async function listAdminProductMedia(): Promise<AdminMediaProductRow[]> {
  const rows = await prisma.productMedia.findMany({
    orderBy: { uploadedAt: "desc" },
    take: 100,
    include: {
      product: {
        select: {
          id: true,
          name: true,
          producer: { select: { displayName: true } },
        },
      },
    },
  });

  return rows.map((row) => ({
    id: row.id,
    kind: row.kind,
    url: row.url,
    posterUrl: row.posterUrl,
    productId: row.product.id,
    productName: row.product.name,
    producerName: row.product.producer.displayName,
  }));
}

export async function listAdminPaymentQrs(): Promise<AdminPaymentQrRow[]> {
  const rows = await prisma.paymentQR.findMany({
    where: { status: "active" },
    orderBy: { createdAt: "desc" },
    take: 100,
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

export async function listAdminAuditLog(input?: {
  action?: AdminActionKind;
  adminId?: string;
  limit?: number;
}): Promise<AdminAuditLogRow[]> {
  const limit = Math.min(input?.limit ?? 100, 200);

  const rows = await prisma.adminAction.findMany({
    where: {
      ...(input?.action ? { action: input.action } : {}),
      ...(input?.adminId ? { adminId: input.adminId } : {}),
    },
    orderBy: { createdAt: "desc" },
    take: limit,
    include: {
      admin: { select: { displayName: true } },
      targetPerson: { select: { displayName: true } },
    },
  });

  return rows.map((row) => ({
    id: row.id,
    adminName: row.admin.displayName,
    action: row.action,
    targetEntityType: row.targetEntityType,
    targetEntityId: row.targetEntityId,
    targetPersonName: row.targetPerson?.displayName ?? null,
    reason: row.reason,
    createdAt: row.createdAt,
  }));
}
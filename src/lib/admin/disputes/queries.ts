import type { DisputeStatus } from "@prisma/client";

import {
  type AdminPaginatedResult,
  adminListNextPageCursor,
  adminListTakeForPage,
  normalizeAdminListLimit,
  parseAdminListPageCursor,
} from "@/lib/admin/pagination";
import { prisma } from "@/lib/db";
import { formatOrderDisplayRef } from "@/lib/order/order-member-display";

import { formatDisputeDisplayRef } from "./display";

export type AdminDisputeListItem = {
  id: string;
  displayRef: string;
  status: DisputeStatus;
  notePreview: string;
  reporterName: string;
  counterpartyName: string;
  orderDisplayRef: string | null;
  createdAt: string;
};

export type AdminDisputeDetail = AdminDisputeListItem & {
  note: string;
  resolutionNote: string | null;
  resolvedAt: string | null;
  noShowParty: "buyer" | "producer" | null;
  reporterId: string;
  counterpartyId: string;
  orderId: string | null;
};

function mapAdminDisputeRows(
  rows: Array<{
    id: string;
    status: DisputeStatus;
    note: string;
    createdAt: Date;
    reporter: { displayName: string };
    counterparty: { displayName: string };
    order: { id: string } | null;
  }>,
): AdminDisputeListItem[] {
  return rows.map((row) => ({
    id: row.id,
    displayRef: formatDisputeDisplayRef(row.id),
    status: row.status,
    notePreview:
      row.note.length > 120 ? `${row.note.slice(0, 117)}…` : row.note,
    reporterName: row.reporter.displayName,
    counterpartyName: row.counterparty.displayName,
    orderDisplayRef: row.order ? formatOrderDisplayRef(row.order.id) : null,
    createdAt: row.createdAt.toISOString(),
  }));
}

export async function listAdminDisputes(input: {
  status?: DisputeStatus;
  limit?: number;
  cursor?: string;
}): Promise<AdminPaginatedResult<AdminDisputeListItem>> {
  const pageSize = normalizeAdminListLimit(input.limit);
  const pageIndex = parseAdminListPageCursor(input.cursor);
  const take = adminListTakeForPage(pageIndex, pageSize);

  const rows = await prisma.dispute.findMany({
    where: input.status ? { status: input.status } : undefined,
    orderBy: [{ createdAt: "desc" }, { id: "desc" }],
    take: take + 1,
    include: {
      reporter: { select: { displayName: true } },
      counterparty: { select: { displayName: true } },
      order: { select: { id: true } },
    },
  });

  const hasMore = rows.length > take;
  const pageRows = rows.slice(0, take);

  return {
    items: mapAdminDisputeRows(pageRows),
    nextCursor: adminListNextPageCursor(pageIndex, hasMore),
  };
}

export async function getAdminDisputeDetail(
  disputeId: string,
): Promise<AdminDisputeDetail | null> {
  const row = await prisma.dispute.findUnique({
    where: { id: disputeId },
    include: {
      reporter: { select: { displayName: true } },
      counterparty: { select: { displayName: true } },
      order: { select: { id: true } },
    },
  });

  if (!row) return null;

  return {
    id: row.id,
    displayRef: formatDisputeDisplayRef(row.id),
    status: row.status,
    notePreview:
      row.note.length > 120 ? `${row.note.slice(0, 117)}…` : row.note,
    note: row.note,
    reporterName: row.reporter.displayName,
    counterpartyName: row.counterparty.displayName,
    reporterId: row.reporterId,
    counterpartyId: row.counterpartyId,
    orderDisplayRef: row.order ? formatOrderDisplayRef(row.order.id) : null,
    orderId: row.orderId,
    createdAt: row.createdAt.toISOString(),
    resolutionNote: row.resolutionNote,
    resolvedAt: row.resolvedAt?.toISOString() ?? null,
    noShowParty: row.noShowParty,
  };
}
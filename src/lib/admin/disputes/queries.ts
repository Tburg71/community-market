import type { DisputeStatus } from "@prisma/client";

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

export async function listAdminDisputes(input: {
  status?: DisputeStatus;
}): Promise<AdminDisputeListItem[]> {
  const rows = await prisma.dispute.findMany({
    where: input.status ? { status: input.status } : undefined,
    orderBy: { createdAt: "desc" },
    include: {
      reporter: { select: { displayName: true } },
      counterparty: { select: { displayName: true } },
      order: { select: { id: true } },
    },
  });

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
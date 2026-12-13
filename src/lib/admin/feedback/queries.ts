import type { FeedbackStatus } from "@prisma/client";

import {
  type AdminPaginatedResult,
  adminListNextPageCursor,
  adminListTakeForPage,
  normalizeAdminListLimit,
  parseAdminListPageCursor,
} from "@/lib/admin/pagination";
import { prisma } from "@/lib/db";

export type AdminFeedbackListItem = {
  id: string;
  title: string;
  description: string | null;
  status: FeedbackStatus;
  score: number;
  adminNote: string | null;
  createdAt: string;
  updatedAt: string;
};

function mapAdminFeedbackRows(
  rows: Array<{
    id: string;
    title: string;
    description: string | null;
    status: FeedbackStatus;
    adminNote: string | null;
    createdAt: Date;
    updatedAt: Date;
    _count: { votes: number };
  }>,
): AdminFeedbackListItem[] {
  return rows.map((row) => ({
    id: row.id,
    title: row.title,
    description: row.description,
    status: row.status,
    score: row._count.votes,
    adminNote: row.adminNote,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  }));
}

export async function listAdminFeedback(input: {
  status?: FeedbackStatus;
  limit?: number;
  cursor?: string;
}): Promise<AdminPaginatedResult<AdminFeedbackListItem>> {
  const pageSize = normalizeAdminListLimit(input.limit);
  const pageIndex = parseAdminListPageCursor(input.cursor);
  const take = adminListTakeForPage(pageIndex, pageSize);

  const rows = await prisma.feedback.findMany({
    where: input.status ? { status: input.status } : undefined,
    include: {
      _count: { select: { votes: true } },
    },
    orderBy: [
      { votes: { _count: "desc" } },
      { createdAt: "desc" },
      { id: "desc" },
    ],
    take: take + 1,
  });

  const hasMore = rows.length > take;
  const pageRows = rows.slice(0, take);

  return {
    items: mapAdminFeedbackRows(pageRows),
    nextCursor: adminListNextPageCursor(pageIndex, hasMore),
  };
}

export async function getAdminFeedbackItem(
  feedbackId: string,
): Promise<AdminFeedbackListItem | null> {
  const row = await prisma.feedback.findUnique({
    where: { id: feedbackId },
    include: { _count: { select: { votes: true } } },
  });

  if (!row) return null;

  return {
    id: row.id,
    title: row.title,
    description: row.description,
    status: row.status,
    score: row._count.votes,
    adminNote: row.adminNote,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}
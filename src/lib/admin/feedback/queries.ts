import type { FeedbackStatus } from "@prisma/client";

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

export async function listAdminFeedback(input: {
  status?: FeedbackStatus;
}): Promise<AdminFeedbackListItem[]> {
  const rows = await prisma.feedback.findMany({
    where: input.status ? { status: input.status } : undefined,
    include: {
      _count: { select: { votes: true } },
    },
  });

  const mapped = rows.map((row) => ({
    id: row.id,
    title: row.title,
    description: row.description,
    status: row.status,
    score: row._count.votes,
    adminNote: row.adminNote,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  }));

  mapped.sort((a, b) => {
    if (b.score !== a.score) return b.score - a.score;
    return b.createdAt.localeCompare(a.createdAt);
  });

  return mapped;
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
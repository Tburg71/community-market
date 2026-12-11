import type { FeedbackStatus } from "@prisma/client";

import { memberCanEditOrDeleteFeedback } from "@/lib/feedback/edit-window";
import { prisma } from "@/lib/db";

export type MemberFeedbackListItem = {
  id: string;
  title: string;
  description: string | null;
  status: FeedbackStatus;
  score: number;
  adminNote: string | null;
  createdAt: string;
  updatedAt: string;
  viewerHasVoted: boolean;
  viewerCanEdit: boolean;
  viewerCanDelete: boolean;
};

export async function listMemberFeedback(input: {
  memberId: string;
  status?: FeedbackStatus;
  limit?: number;
  offset?: number;
}): Promise<MemberFeedbackListItem[]> {
  const limit = input.limit ?? 50;
  const offset = input.offset ?? 0;

  const rows = await prisma.feedback.findMany({
    where: input.status ? { status: input.status } : undefined,
    include: {
      _count: { select: { votes: true } },
      votes: {
        where: { personId: input.memberId },
        select: { id: true },
      },
    },
    take: limit,
    skip: offset,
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
    viewerHasVoted: row.votes.length > 0,
    viewerCanEdit: memberCanEditOrDeleteFeedback({
      status: row.status,
      createdAt: row.createdAt,
      personId: row.personId,
      memberId: input.memberId,
    }),
    viewerCanDelete: memberCanEditOrDeleteFeedback({
      status: row.status,
      createdAt: row.createdAt,
      personId: row.personId,
      memberId: input.memberId,
    }),
  }));

  mapped.sort((a, b) => {
    if (b.score !== a.score) return b.score - a.score;
    return b.createdAt.localeCompare(a.createdAt);
  });

  return mapped;
}
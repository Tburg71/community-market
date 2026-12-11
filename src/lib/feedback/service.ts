import type { FeedbackStatus } from "@prisma/client";

import {
  FEEDBACK_DECLINED_VOTE_MESSAGE,
  FEEDBACK_DUPLICATE_VOTE_MESSAGE,
  FEEDBACK_EDIT_BLOCKED_MESSAGE,
  FEEDBACK_VOTE_RATE_LIMIT_MESSAGE,
} from "@/lib/feedback/constants";
import { memberCanEditOrDeleteFeedback } from "@/lib/feedback/edit-window";
import type { MemberFeedbackListItem } from "@/lib/feedback/queries";
import { listMemberFeedback } from "@/lib/feedback/queries";
import type {
  CreateFeedbackBody,
  PatchFeedbackBody,
} from "@/lib/feedback/validation";
import { countMemberFeedbackVotesToday } from "@/lib/feedback/vote-rate-limit";
import { prisma } from "@/lib/db";

export type FeedbackServiceError = {
  ok: false;
  status: number;
  error: string;
};

export type FeedbackServiceOk<T> = { ok: true; data: T };

export async function createMemberFeedback(
  memberId: string,
  body: CreateFeedbackBody,
): Promise<
  FeedbackServiceOk<{ id: string }> | FeedbackServiceError
> {
  const created = await prisma.feedback.create({
    data: {
      personId: memberId,
      title: body.title,
      description: body.description,
      status: "open",
    },
    select: { id: true },
  });

  return { ok: true, data: { id: created.id } };
}

export async function patchMemberFeedback(
  memberId: string,
  feedbackId: string,
  body: PatchFeedbackBody,
): Promise<FeedbackServiceOk<{ id: string }> | FeedbackServiceError> {
  const feedback = await prisma.feedback.findUnique({
    where: { id: feedbackId },
    select: {
      id: true,
      personId: true,
      status: true,
      createdAt: true,
    },
  });

  if (!feedback) {
    return { ok: false, status: 404, error: "Feedback not found" };
  }

  if (feedback.personId !== memberId) {
    return { ok: false, status: 403, error: "Forbidden" };
  }

  if (
    !memberCanEditOrDeleteFeedback({
      status: feedback.status,
      createdAt: feedback.createdAt,
      personId: feedback.personId,
      memberId,
    })
  ) {
    return {
      ok: false,
      status: 422,
      error: FEEDBACK_EDIT_BLOCKED_MESSAGE,
    };
  }

  if (body.title === undefined && body.description === undefined) {
    return { ok: false, status: 422, error: "No changes provided" };
  }

  await prisma.feedback.update({
    where: { id: feedback.id },
    data: {
      ...(body.title !== undefined ? { title: body.title } : {}),
      ...(body.description !== undefined
        ? { description: body.description }
        : {}),
    },
  });

  return { ok: true, data: { id: feedback.id } };
}

export async function deleteMemberFeedback(
  memberId: string,
  feedbackId: string,
): Promise<FeedbackServiceOk<{ id: string }> | FeedbackServiceError> {
  const feedback = await prisma.feedback.findUnique({
    where: { id: feedbackId },
    select: {
      id: true,
      personId: true,
      status: true,
      createdAt: true,
    },
  });

  if (!feedback) {
    return { ok: false, status: 404, error: "Feedback not found" };
  }

  if (feedback.personId !== memberId) {
    return { ok: false, status: 403, error: "Forbidden" };
  }

  if (
    !memberCanEditOrDeleteFeedback({
      status: feedback.status,
      createdAt: feedback.createdAt,
      personId: feedback.personId,
      memberId,
    })
  ) {
    return {
      ok: false,
      status: 422,
      error: FEEDBACK_EDIT_BLOCKED_MESSAGE,
    };
  }

  await prisma.feedback.delete({ where: { id: feedback.id } });
  return { ok: true, data: { id: feedback.id } };
}

async function getFeedbackVoteDailyLimit(): Promise<number> {
  const config = await prisma.systemConfig.findUnique({ where: { id: 1 } });
  return config?.feedbackVoteDailyLimit ?? 20;
}

export async function addMemberFeedbackVote(
  memberId: string,
  feedbackId: string,
  now: Date = new Date(),
): Promise<
  FeedbackServiceOk<{ score: number; viewerHasVoted: true }> | FeedbackServiceError
> {
  const feedback = await prisma.feedback.findUnique({
    where: { id: feedbackId },
    select: { id: true, status: true },
  });

  if (!feedback) {
    return { ok: false, status: 404, error: "Feedback not found" };
  }

  if (feedback.status === "declined") {
    return {
      ok: false,
      status: 422,
      error: FEEDBACK_DECLINED_VOTE_MESSAGE,
    };
  }

  const existing = await prisma.feedbackVote.findUnique({
    where: {
      feedbackId_personId: {
        feedbackId,
        personId: memberId,
      },
    },
    select: { id: true },
  });

  if (existing) {
    return {
      ok: false,
      status: 409,
      error: FEEDBACK_DUPLICATE_VOTE_MESSAGE,
    };
  }

  const dailyLimit = await getFeedbackVoteDailyLimit();
  const votesToday = await countMemberFeedbackVotesToday(memberId, now);
  if (votesToday >= dailyLimit) {
    return {
      ok: false,
      status: 429,
      error: FEEDBACK_VOTE_RATE_LIMIT_MESSAGE,
    };
  }

  await prisma.feedbackVote.create({
    data: {
      feedbackId,
      personId: memberId,
    },
  });

  const score = await prisma.feedbackVote.count({
    where: { feedbackId },
  });

  return { ok: true, data: { score, viewerHasVoted: true } };
}

export async function removeMemberFeedbackVote(
  memberId: string,
  feedbackId: string,
): Promise<
  | FeedbackServiceOk<{ score: number; viewerHasVoted: false }>
  | FeedbackServiceError
> {
  const deleted = await prisma.feedbackVote.deleteMany({
    where: { feedbackId, personId: memberId },
  });

  if (deleted.count === 0) {
    return { ok: false, status: 404, error: "Vote not found" };
  }

  const score = await prisma.feedbackVote.count({
    where: { feedbackId },
  });

  return { ok: true, data: { score, viewerHasVoted: false } };
}

export async function getMemberFeedbackBoard(input: {
  memberId: string;
  status?: FeedbackStatus;
  limit?: number;
  offset?: number;
}): Promise<MemberFeedbackListItem[]> {
  return listMemberFeedback(input);
}
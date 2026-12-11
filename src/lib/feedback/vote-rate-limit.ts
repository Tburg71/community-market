import { prisma } from "@/lib/db";

/** UTC calendar-day window for feedback vote rate limits (UC-SC-37, UC-SC-75). */
export function startOfUtcDay(now: Date): Date {
  return new Date(
    Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()),
  );
}

export async function countMemberFeedbackVotesToday(
  memberId: string,
  now: Date = new Date(),
): Promise<number> {
  const dayStart = startOfUtcDay(now);
  return prisma.feedbackVote.count({
    where: {
      personId: memberId,
      createdAt: { gte: dayStart },
    },
  });
}
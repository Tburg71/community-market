import { NextResponse } from "next/server";

import { requireSession } from "@/lib/api/session-auth";
import {
  addMemberFeedbackVote,
  removeMemberFeedbackVote,
} from "@/lib/feedback/service";

type RouteParams = { params: Promise<{ id: string }> };

export async function POST(_request: Request, context: RouteParams) {
  const auth = await requireSession();
  if (!auth.ok) return auth.response;

  const { id } = await context.params;
  const result = await addMemberFeedbackVote(auth.userId, id);
  if (!result.ok) {
    return NextResponse.json({ error: result.error }, { status: result.status });
  }

  return NextResponse.json({
    score: result.data.score,
    viewerHasVoted: result.data.viewerHasVoted,
  });
}

export async function DELETE(_request: Request, context: RouteParams) {
  const auth = await requireSession();
  if (!auth.ok) return auth.response;

  const { id } = await context.params;
  const result = await removeMemberFeedbackVote(auth.userId, id);
  if (!result.ok) {
    return NextResponse.json({ error: result.error }, { status: result.status });
  }

  return NextResponse.json({
    score: result.data.score,
    viewerHasVoted: result.data.viewerHasVoted,
  });
}
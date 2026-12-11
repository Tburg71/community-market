import type { FeedbackStatus } from "@prisma/client";
import { NextResponse } from "next/server";

import { requireSession } from "@/lib/api/session-auth";
import {
  createMemberFeedback,
  getMemberFeedbackBoard,
} from "@/lib/feedback/service";
import { createFeedbackBodySchema } from "@/lib/feedback/validation";

const STATUS_VALUES: FeedbackStatus[] = [
  "open",
  "planned",
  "in_progress",
  "done",
  "declined",
];

export async function GET(request: Request) {
  const auth = await requireSession();
  if (!auth.ok) return auth.response;

  const url = new URL(request.url);
  const statusParam = url.searchParams.get("status");
  let status: FeedbackStatus | undefined;
  if (statusParam) {
    if (!STATUS_VALUES.includes(statusParam as FeedbackStatus)) {
      return NextResponse.json({ error: "Invalid status filter" }, { status: 422 });
    }
    status = statusParam as FeedbackStatus;
  }

  const limitRaw = url.searchParams.get("limit");
  const offsetRaw = url.searchParams.get("offset");
  const limit = limitRaw ? Number.parseInt(limitRaw, 10) : undefined;
  const offset = offsetRaw ? Number.parseInt(offsetRaw, 10) : undefined;

  if (
    (limit !== undefined && (!Number.isFinite(limit) || limit < 1 || limit > 100)) ||
    (offset !== undefined && (!Number.isFinite(offset) || offset < 0))
  ) {
    return NextResponse.json({ error: "Invalid pagination" }, { status: 422 });
  }

  const items = await getMemberFeedbackBoard({
    memberId: auth.userId,
    status,
    limit,
    offset,
  });

  return NextResponse.json({ items });
}

export async function POST(request: Request) {
  const auth = await requireSession();
  if (!auth.ok) return auth.response;

  const json: unknown = await request.json().catch(() => null);
  const parsed = createFeedbackBodySchema.safeParse(json);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Validation failed", details: parsed.error.flatten() },
      { status: 422 },
    );
  }

  const result = await createMemberFeedback(auth.userId, parsed.data);
  if (!result.ok) {
    return NextResponse.json({ error: result.error }, { status: result.status });
  }

  return NextResponse.json({ id: result.data.id }, { status: 201 });
}
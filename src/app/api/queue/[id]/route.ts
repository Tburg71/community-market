import { NextResponse } from "next/server";

import { logApiRouteError } from "@/lib/observability/log-api-route-error";

import { requireSession } from "@/lib/api/session-auth";
import { leaveQueueEntry } from "@/lib/queue/leave";
import { QueueServiceError } from "@/lib/queue/errors";

type RouteContext = { params: Promise<{ id: string }> };

export async function DELETE(_request: Request, context: RouteContext) {
  const auth = await requireSession();
  if (!auth.ok) return auth.response;

  const { id } = await context.params;

  try {
    const entry = await leaveQueueEntry(auth.userId, id);
    return NextResponse.json({ entry });
  } catch (error) {
    if (error instanceof QueueServiceError) {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }
    logApiRouteError("queue DELETE error", error);
    return NextResponse.json(
      { error: "Could not leave queue" },
      { status: 500 },
    );
  }
}
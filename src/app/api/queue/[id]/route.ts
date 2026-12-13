import { NextResponse } from "next/server";

import { logApiRouteError } from "@/lib/observability/log-api-route-error";

import { requireSession } from "@/lib/api/session-auth";
import { updateQueueEntry } from "@/lib/queue/edit";
import { leaveQueueEntry } from "@/lib/queue/leave";
import { QueueServiceError } from "@/lib/queue/errors";
import { parseUpdateQueueBody } from "@/lib/queue/validation";

type RouteContext = { params: Promise<{ id: string }> };

export async function PATCH(request: Request, context: RouteContext) {
  const auth = await requireSession();
  if (!auth.ok) return auth.response;

  const { id } = await context.params;

  const json: unknown = await request.json().catch(() => null);
  const parsed = parseUpdateQueueBody(json);
  if (!parsed.ok) {
    return NextResponse.json(
      { error: "Validation failed", details: parsed.error },
      { status: 422 },
    );
  }

  try {
    const entry = await updateQueueEntry(auth.userId, id, parsed.value);
    return NextResponse.json({ entry });
  } catch (error) {
    if (error instanceof QueueServiceError) {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }
    console.error("queue PATCH error", error);
    return NextResponse.json(
      { error: "Could not update queue entry" },
      { status: 500 },
    );
  }
}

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
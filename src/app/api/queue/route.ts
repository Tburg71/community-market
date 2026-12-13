import { NextResponse } from "next/server";

import { logApiRouteError } from "@/lib/observability/log-api-route-error";

import { requireSession } from "@/lib/api/session-auth";
import { joinProductQueue } from "@/lib/queue/join";
import { QueueServiceError } from "@/lib/queue/errors";
import { parseJoinQueueBody } from "@/lib/queue/validation";

export async function POST(request: Request) {
  const auth = await requireSession();
  if (!auth.ok) return auth.response;

  const json: unknown = await request.json().catch(() => null);
  const parsed = parseJoinQueueBody(json);
  if (!parsed.ok) {
    return NextResponse.json(
      { error: "Validation failed", details: parsed.error },
      { status: 422 },
    );
  }

  try {
    const entry = await joinProductQueue(auth.userId, parsed.value);
    return NextResponse.json({ entry }, { status: 201 });
  } catch (error) {
    if (error instanceof QueueServiceError) {
      return NextResponse.json(
        { error: error.message, details: error.details },
        { status: error.status },
      );
    }
    logApiRouteError("queue POST error", error);
    return NextResponse.json(
      { error: "Could not join queue" },
      { status: 500 },
    );
  }
}
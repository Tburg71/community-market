import { NextResponse } from "next/server";

import { logApiRouteError } from "@/lib/observability/log-api-route-error";

import { requireProducerAccess } from "@/lib/api/producer-auth";
import { cancelProducerBatch } from "@/lib/batch/batch-control";
import { BatchServiceError } from "@/lib/batch/service";

type RouteContext = { params: Promise<{ id: string }> };

export async function POST(_request: Request, context: RouteContext) {
  const authResult = await requireProducerAccess();
  if (!authResult.ok) return authResult.response;

  const { id } = await context.params;

  try {
    const result = await cancelProducerBatch(authResult.userId, id);
    return NextResponse.json(result);
  } catch (error) {
    if (error instanceof BatchServiceError) {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }
    logApiRouteError("batches cancel failed", error);
    return NextResponse.json({ error: "Could not cancel batch" }, { status: 500 });
  }
}
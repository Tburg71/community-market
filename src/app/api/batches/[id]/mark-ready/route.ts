import { NextResponse } from "next/server";

import { logApiRouteError } from "@/lib/observability/log-api-route-error";

import { requireProducerAccess } from "@/lib/api/producer-auth";
import { BatchServiceError } from "@/lib/batch/service";
import { markProducerBatchReady } from "@/lib/batch/mark-ready";

type RouteContext = { params: Promise<{ id: string }> };

export async function POST(_request: Request, context: RouteContext) {
  const authResult = await requireProducerAccess();
  if (!authResult.ok) return authResult.response;

  const { id } = await context.params;

  try {
    const result = await markProducerBatchReady(authResult.userId, id);
    return NextResponse.json({
      batch: result.batch,
      alreadyReady: result.alreadyReady,
      ordersUpdated: result.ordersUpdated,
      notifiedOrderCount: result.notifiedOrderCount,
    });
  } catch (error) {
    if (error instanceof BatchServiceError) {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }
    logApiRouteError("batches mark-ready failed", error);
    return NextResponse.json(
      { error: "Could not mark batch ready" },
      { status: 500 },
    );
  }
}
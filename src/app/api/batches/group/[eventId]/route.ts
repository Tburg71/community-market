import { NextResponse } from "next/server";

import { logApiRouteError } from "@/lib/observability/log-api-route-error";

import { requireProducerAccess } from "@/lib/api/producer-auth";
import {
  BatchServiceError,
  deleteProducerBatchGroup,
} from "@/lib/batch/service";

type RouteContext = {
  params: Promise<{ eventId: string }>;
};

export async function DELETE(_request: Request, context: RouteContext) {
  const authResult = await requireProducerAccess();
  if (!authResult.ok) return authResult.response;

  const { eventId } = await context.params;

  try {
    const result = await deleteProducerBatchGroup(authResult.userId, eventId);
    return NextResponse.json(result);
  } catch (error) {
    if (error instanceof BatchServiceError) {
      return NextResponse.json(
        { error: error.message },
        { status: error.status },
      );
    }
    logApiRouteError("batch group delete failed", error);
    return NextResponse.json(
      { error: "Could not delete batch group" },
      { status: 500 },
    );
  }
}
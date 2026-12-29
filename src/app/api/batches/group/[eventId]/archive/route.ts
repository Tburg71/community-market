import { NextResponse } from "next/server";

import { logApiRouteError } from "@/lib/observability/log-api-route-error";

import { requireProducerAccess } from "@/lib/api/producer-auth";
import {
  archiveProducerBatchGroup,
  BatchServiceError,
} from "@/lib/batch/service";

type RouteContext = {
  params: Promise<{ eventId: string }>;
};

export async function POST(_request: Request, context: RouteContext) {
  const authResult = await requireProducerAccess();
  if (!authResult.ok) return authResult.response;

  const { eventId } = await context.params;

  try {
    const result = await archiveProducerBatchGroup(authResult.userId, eventId);
    return NextResponse.json(result);
  } catch (error) {
    if (error instanceof BatchServiceError) {
      return NextResponse.json(
        { error: error.message },
        { status: error.status },
      );
    }
    logApiRouteError("batch group archive failed", error);
    return NextResponse.json(
      { error: "Could not archive batch group" },
      { status: 500 },
    );
  }
}
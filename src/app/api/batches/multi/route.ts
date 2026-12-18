import { NextResponse } from "next/server";

import { logApiRouteError } from "@/lib/observability/log-api-route-error";

import { requireProducerAccess } from "@/lib/api/producer-auth";
import { parseMultiBatchBody } from "@/lib/batch/batch-validation";
import { isProducerCapacityError } from "@/lib/producer/capacity-errors";
import { BatchServiceError, createMultiBatches } from "@/lib/batch/service";

export async function POST(request: Request) {
  const authResult = await requireProducerAccess();
  if (!authResult.ok) return authResult.response;

  const json: unknown = await request.json().catch(() => null);
  const parsed = parseMultiBatchBody(json);
  if (!parsed.ok) {
    return NextResponse.json(
      { error: "Validation failed", details: parsed.error },
      { status: 422 },
    );
  }

  try {
    const result = await createMultiBatches(authResult.userId, parsed.value);
    const status = parsed.value.previewOnly ? 200 : 201;
    return NextResponse.json(result, { status });
  } catch (error) {
    if (isProducerCapacityError(error)) {
      return NextResponse.json(error.toJson(), { status: 422 });
    }
    if (error instanceof BatchServiceError) {
      return NextResponse.json(
        { error: error.message },
        { status: error.status },
      );
    }
    logApiRouteError("batches/multi POST failed", error);
    return NextResponse.json(
      { error: "Could not create batches" },
      { status: 500 },
    );
  }
}
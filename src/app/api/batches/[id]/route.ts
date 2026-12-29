import { NextResponse } from "next/server";

import { logApiRouteError } from "@/lib/observability/log-api-route-error";

import { requireProducerAccess } from "@/lib/api/producer-auth";
import { parseBatchPatchBody } from "@/lib/batch/batch-validation";
import { mapBatchDbError } from "@/lib/batch/map-batch-db-error";
import {
  BatchServiceError,
  deleteProducerBatch,
  getProducerBatch,
  patchProducerBatch,
} from "@/lib/batch/service";

type RouteContext = { params: Promise<{ id: string }> };

export async function GET(_request: Request, context: RouteContext) {
  const authResult = await requireProducerAccess();
  if (!authResult.ok) return authResult.response;

  const { id } = await context.params;
  const batch = await getProducerBatch(authResult.userId, id);
  if (!batch) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }
  return NextResponse.json({ batch });
}

export async function PATCH(request: Request, context: RouteContext) {
  const authResult = await requireProducerAccess();
  if (!authResult.ok) return authResult.response;

  const { id } = await context.params;
  const json: unknown = await request.json().catch(() => null);
  const parsed = parseBatchPatchBody(json);
  if (!parsed.ok) {
    return NextResponse.json(
      { error: "Validation failed", details: parsed.error },
      { status: 422 },
    );
  }

  try {
    const batch = await patchProducerBatch(
      authResult.userId,
      id,
      parsed.value,
    );
    return NextResponse.json({ batch });
  } catch (error) {
    return mapBatchError(error);
  }
}

export async function DELETE(_request: Request, context: RouteContext) {
  const authResult = await requireProducerAccess();
  if (!authResult.ok) return authResult.response;

  const { id } = await context.params;

  try {
    await deleteProducerBatch(authResult.userId, id);
    return NextResponse.json({ ok: true });
  } catch (error) {
    return mapBatchError(error);
  }
}

function mapBatchError(error: unknown) {
  if (error instanceof BatchServiceError) {
    return NextResponse.json({ error: error.message }, { status: error.status });
  }
  const mapped = mapBatchDbError(error);
  if (mapped) {
    return NextResponse.json({ error: mapped.message }, { status: mapped.status });
  }
  logApiRouteError("batches [id] route error", error);
  return NextResponse.json(
    { error: "Could not process batch request" },
    { status: 500 },
  );
}
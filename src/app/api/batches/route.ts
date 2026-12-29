import { NextResponse } from "next/server";

import { logApiRouteError } from "@/lib/observability/log-api-route-error";

import { requireProducerAccess } from "@/lib/api/producer-auth";
import {
  parseBatchCreateBody,
  parseWizardBatchBody,
} from "@/lib/batch/batch-validation";
import { isProducerCapacityError } from "@/lib/producer/capacity-errors";
import {
  BatchServiceError,
  createBatch,
  createWizardBatch,
  listProducerBatches,
} from "@/lib/batch/service";

export async function GET() {
  const authResult = await requireProducerAccess();
  if (!authResult.ok) return authResult.response;

  const batches = await listProducerBatches(authResult.userId);
  return NextResponse.json({ batches });
}

export async function POST(request: Request) {
  const authResult = await requireProducerAccess();
  if (!authResult.ok) return authResult.response;

  const json: unknown = await request.json().catch(() => null);

  const parsedFull = parseBatchCreateBody(json);
  if (parsedFull.ok) {
    try {
      const batch = await createBatch(authResult.userId, parsedFull.value);
      return NextResponse.json({ batch }, { status: 201 });
    } catch (error) {
      return mapBatchError(error);
    }
  }

  const parsedWizard = parseWizardBatchBody(json);
  if (!parsedWizard.ok) {
    return NextResponse.json(
      { error: "Validation failed", details: parsedFull.error },
      { status: 422 },
    );
  }

  try {
    const batch = await createWizardBatch(
      authResult.userId,
      parsedWizard.value,
    );
    return NextResponse.json({ batch }, { status: 201 });
  } catch (error) {
    return mapBatchError(error);
  }
}

function mapBatchError(error: unknown) {
  if (isProducerCapacityError(error)) {
    return NextResponse.json(error.toJson(), { status: 422 });
  }
  if (error instanceof BatchServiceError) {
    return NextResponse.json({ error: error.message }, { status: error.status });
  }
  logApiRouteError("batches route error", error);
  return NextResponse.json(
    { error: "Could not process batch request" },
    { status: 500 },
  );
}
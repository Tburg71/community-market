import { NextResponse } from "next/server";

import { requireProducerAccess } from "@/lib/api/producer-auth";
import { closeProducerBatchEarly } from "@/lib/batch/batch-control";
import { BatchServiceError } from "@/lib/batch/service";

type RouteContext = { params: Promise<{ id: string }> };

export async function POST(_request: Request, context: RouteContext) {
  const authResult = await requireProducerAccess();
  if (!authResult.ok) return authResult.response;

  const { id } = await context.params;

  try {
    const result = await closeProducerBatchEarly(authResult.userId, id);
    return NextResponse.json(result);
  } catch (error) {
    if (error instanceof BatchServiceError) {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }
    console.error("batches close-early failed", error);
    return NextResponse.json(
      { error: "Could not close batch early" },
      { status: 500 },
    );
  }
}
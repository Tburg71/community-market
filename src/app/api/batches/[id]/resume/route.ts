import { NextResponse } from "next/server";

import { requireProducerAccess } from "@/lib/api/producer-auth";
import { resumeProducerBatch } from "@/lib/batch/batch-control";
import { BatchServiceError } from "@/lib/batch/service";

type RouteContext = { params: Promise<{ id: string }> };

export async function POST(_request: Request, context: RouteContext) {
  const authResult = await requireProducerAccess();
  if (!authResult.ok) return authResult.response;

  const { id } = await context.params;

  try {
    const result = await resumeProducerBatch(authResult.userId, id);
    return NextResponse.json(result);
  } catch (error) {
    if (error instanceof BatchServiceError) {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }
    console.error("batches resume failed", error);
    return NextResponse.json({ error: "Could not resume batch" }, { status: 500 });
  }
}
import { NextResponse } from "next/server";

import { requireProducerAccess } from "@/lib/api/producer-auth";
import { BatchServiceError, archiveProducerBatch } from "@/lib/batch/service";

type RouteContext = { params: Promise<{ id: string }> };

export async function POST(_request: Request, context: RouteContext) {
  const authResult = await requireProducerAccess();
  if (!authResult.ok) return authResult.response;

  const { id } = await context.params;

  try {
    const batch = await archiveProducerBatch(authResult.userId, id);
    return NextResponse.json({ batch });
  } catch (error) {
    if (error instanceof BatchServiceError) {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }
    console.error("batches archive failed", error);
    return NextResponse.json({ error: "Could not archive batch" }, { status: 500 });
  }
}
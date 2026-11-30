import { NextResponse } from "next/server";

import { requireProducerAccess } from "@/lib/api/producer-auth";
import { isMuxConfigured } from "@/lib/media/storage-config";

type RouteContext = { params: Promise<{ uploadId: string }> };

/** Local dev stub when Mux credentials are absent. */
export async function PUT(_request: Request, context: RouteContext) {
  if (isMuxConfigured()) {
    return NextResponse.json({ error: "Not available" }, { status: 404 });
  }
  const authResult = await requireProducerAccess();
  if (!authResult.ok) return authResult.response;
  const { uploadId } = await context.params;
  return NextResponse.json({ ok: true, muxUploadId: uploadId });
}
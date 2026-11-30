import { randomUUID } from "node:crypto";

import { NextResponse } from "next/server";

import { requireProducerAccess } from "@/lib/api/producer-auth";
import { prisma } from "@/lib/db";
import { getMediaCapsForProducer } from "@/lib/media/caps";
import { countReadyProductMediaForProducer } from "@/lib/media/count-ready-media";
import { createMuxDirectUpload } from "@/lib/media/mux-client";
import { parseVideoUploadRequest } from "@/lib/media/upload-request-validation";

export async function POST(request: Request) {
  const authResult = await requireProducerAccess();
  if (!authResult.ok) return authResult.response;

  const json: unknown = await request.json().catch(() => null);
  const parsed = parseVideoUploadRequest(json);
  if (!parsed.ok) {
    return NextResponse.json(
      { error: "Validation failed", details: parsed.error },
      { status: 422 },
    );
  }

  const caps = await getMediaCapsForProducer(authResult.userId);
  const counts = await countReadyProductMediaForProducer(
    authResult.userId,
    parsed.value.productId,
  );
  if (counts.videos >= caps.maxVideos) {
    return NextResponse.json(
      { error: `Video cap reached (${caps.maxVideos})` },
      { status: 422 },
    );
  }

  const mux = await createMuxDirectUpload();
  const uploadId = randomUUID();
  const upload = await prisma.mediaUpload.create({
    data: {
      id: uploadId,
      personId: authResult.userId,
      productId: parsed.value.productId ?? null,
      kind: "video",
      status: "pending",
      sourceUrl: mux.uploadId,
      contentType: "video/*",
    },
  });

  return NextResponse.json({
    upload: {
      id: upload.id,
      uploadUrl: mux.uploadUrl,
      muxUploadId: mux.uploadId,
      maxDurationSeconds: caps.maxVideoSeconds,
    },
  });
}
import { randomUUID } from "node:crypto";

import { NextResponse } from "next/server";

import { requireProducerAccess } from "@/lib/api/producer-auth";
import { prisma } from "@/lib/db";
import { getMediaCapsForProducer } from "@/lib/media/caps";
import { countReadyProductMediaForProducer } from "@/lib/media/count-ready-media";
import { createPresignedPutUrl } from "@/lib/media/object-storage";
import { parseImageUploadRequest } from "@/lib/media/upload-request-validation";

export async function POST(request: Request) {
  const authResult = await requireProducerAccess();
  if (!authResult.ok) return authResult.response;

  const json: unknown = await request.json().catch(() => null);
  const parsed = parseImageUploadRequest(json);
  if (!parsed.ok) {
    return NextResponse.json(
      { error: "Validation failed", details: parsed.error },
      { status: 422 },
    );
  }

  const caps = await getMediaCapsForProducer(authResult.userId);
  if (parsed.value.bytes > caps.maxProcessedImageBytes) {
    return NextResponse.json(
      { error: "Image exceeds max processed size for this plan" },
      { status: 422 },
    );
  }

  const counts = await countReadyProductMediaForProducer(
    authResult.userId,
    parsed.value.productId,
  );
  if (counts.images >= caps.maxImages) {
    return NextResponse.json(
      { error: `Image cap reached (${caps.maxImages})` },
      { status: 422 },
    );
  }

  const uploadId = randomUUID();
  const objectKey = `uploads/${authResult.userId}/${uploadId}/source.webp`;
  const { uploadUrl, publicUrl } = await createPresignedPutUrl(
    objectKey,
    parsed.value.contentType,
  );

  const upload = await prisma.mediaUpload.create({
    data: {
      id: uploadId,
      personId: authResult.userId,
      productId: parsed.value.productId ?? null,
      kind: "image",
      status: "pending",
      sourceUrl: publicUrl,
      contentType: parsed.value.contentType,
      bytes: parsed.value.bytes,
    },
  });

  return NextResponse.json({
    upload: {
      id: upload.id,
      uploadUrl,
      sourceUrl: publicUrl,
    },
  });
}
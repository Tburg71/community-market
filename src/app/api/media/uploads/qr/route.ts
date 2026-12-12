import { randomUUID } from "node:crypto";

import { NextResponse } from "next/server";

import { requireSession } from "@/lib/api/session-auth";
import { prisma } from "@/lib/db";
import { getMaxProcessedQrBytes } from "@/lib/media/process-qr-upload";
import { createPresignedPutUrl } from "@/lib/media/object-storage";
import { parseImageUploadRequest } from "@/lib/media/upload-request-validation";

export async function POST(request: Request) {
  const auth = await requireSession();
  if (!auth.ok) return auth.response;

  const json: unknown = await request.json().catch(() => null);
  const parsed = parseImageUploadRequest(json);
  if (!parsed.ok) {
    return NextResponse.json(
      { error: "Validation failed", details: parsed.error },
      { status: 422 },
    );
  }

  const maxProcessedQrBytes = await getMaxProcessedQrBytes();
  if (parsed.value.bytes > maxProcessedQrBytes) {
    return NextResponse.json(
      { error: "QR image exceeds max processed size" },
      { status: 422 },
    );
  }

  const uploadId = randomUUID();
  const objectKey = `uploads/${auth.userId}/${uploadId}/source.webp`;
  const { uploadUrl, publicUrl } = await createPresignedPutUrl(
    objectKey,
    parsed.value.contentType,
  );

  const upload = await prisma.mediaUpload.create({
    data: {
      id: uploadId,
      personId: auth.userId,
      productId: null,
      kind: "qr",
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
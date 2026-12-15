import { randomUUID } from "node:crypto";

import { NextResponse } from "next/server";

import { requireSession } from "@/lib/api/session-auth";
import { prisma } from "@/lib/db";
import { getMaxProcessedProblemReportScreenshotBytes } from "@/lib/media/process-problem-report-screenshot-upload";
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

  const maxProcessedBytes = await getMaxProcessedProblemReportScreenshotBytes();
  if (parsed.value.bytes > maxProcessedBytes) {
    return NextResponse.json(
      { error: "Screenshot exceeds max processed size" },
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
      kind: "problem_report_screenshot",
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
import { NextResponse } from "next/server";

import { requireProducerAccess } from "@/lib/api/producer-auth";
import { requireSession } from "@/lib/api/session-auth";
import { processReadyImageUpload } from "@/lib/media/process-image-upload";
import { processReadyProblemReportScreenshotUpload } from "@/lib/media/process-problem-report-screenshot-upload";
import { processReadyQrUpload } from "@/lib/media/process-qr-upload";
import { finalizeVideoUpload } from "@/lib/media/finalize-video-upload";
import { isMuxConfigured } from "@/lib/media/storage-config";
import { prisma } from "@/lib/db";
import { isProductionRuntime } from "@/lib/runtime-env";

type RouteContext = { params: Promise<{ id: string }> };

export async function POST(request: Request, context: RouteContext) {
  const sessionAuth = await requireSession();
  if (!sessionAuth.ok) return sessionAuth.response;

  const { id } = await context.params;
  const upload = await prisma.mediaUpload.findFirst({
    where: { id, personId: sessionAuth.userId },
  });
  if (!upload) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  const json: unknown = await request.json().catch(() => ({}));
  const body =
    json && typeof json === "object"
      ? (json as {
          durationSeconds?: number;
          assetId?: string;
          playbackId?: string;
        })
      : {};

  if (upload.kind === "qr") {
    const result = await processReadyQrUpload(id, sessionAuth.userId);
    if (!result.ok) {
      return NextResponse.json({ error: result.error }, { status: result.status });
    }
  } else if (upload.kind === "problem_report_screenshot") {
    const result = await processReadyProblemReportScreenshotUpload(
      id,
      sessionAuth.userId,
    );
    if (!result.ok) {
      return NextResponse.json({ error: result.error }, { status: result.status });
    }
  } else if (upload.kind === "image" || upload.kind === "producer_logo") {
    const producerAuth = await requireProducerAccess();
    if (!producerAuth.ok) return producerAuth.response;
    if (producerAuth.userId !== sessionAuth.userId) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }
    const result = await processReadyImageUpload(id, sessionAuth.userId);
    if (!result.ok) {
      return NextResponse.json({ error: result.error }, { status: result.status });
    }
  } else if (
    upload.kind === "video" ||
    upload.kind === "producer_profile_video"
  ) {
    const producerAuth = await requireProducerAccess();
    if (!producerAuth.ok) return producerAuth.response;
    if (producerAuth.userId !== sessionAuth.userId) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }
    const allowClientVideoMetadata =
      !isProductionRuntime() || !isMuxConfigured();
    const videoOptions = allowClientVideoMetadata ? body : undefined;
    const result = await finalizeVideoUpload(
      id,
      sessionAuth.userId,
      videoOptions,
    );
    if (!result.ok) {
      return NextResponse.json({ error: result.error }, { status: result.status });
    }
  } else {
    return NextResponse.json({ error: "Unsupported upload kind" }, { status: 422 });
  }

  const refreshed = await prisma.mediaUpload.findUnique({ where: { id } });
  return NextResponse.json({ upload: refreshed });
}
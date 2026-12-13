import { NextResponse } from "next/server";

import { finalizeVideoUpload } from "@/lib/media/finalize-video-upload";
import {
  muxSignatureHeaderName,
  verifyMuxWebhookSignature,
} from "@/lib/media/mux-webhook";
import { playbackIdFromAsset } from "@/lib/media/mux-client";
import { prisma } from "@/lib/db";

type MuxWebhookBody = {
  type?: string;
  data?: {
    id?: string;
    upload_id?: string;
    duration?: number;
    playback_ids?: Array<{ id: string; policy?: string }>;
  };
};

export async function POST(request: Request) {
  const rawBody = await request.text();
  const signature = request.headers.get(muxSignatureHeaderName());
  const verified = verifyMuxWebhookSignature(rawBody, signature);
  if (!verified.ok) {
    return NextResponse.json(
      { error: verified.error },
      { status: verified.status },
    );
  }

  let json: unknown;
  try {
    json = JSON.parse(rawBody) as unknown;
  } catch {
    return NextResponse.json({ error: "Invalid payload" }, { status: 400 });
  }
  if (!json || typeof json !== "object") {
    return NextResponse.json({ error: "Invalid payload" }, { status: 400 });
  }
  const body = json as MuxWebhookBody;
  if (body.type !== "video.asset.ready" || !body.data?.id) {
    return NextResponse.json({ ok: true, ignored: true });
  }

  const upload = await prisma.mediaUpload.findFirst({
    where: {
      sourceUrl: body.data.upload_id ?? body.data.id,
      kind: { in: ["video", "producer_profile_video"] },
    },
  });
  if (!upload) {
    return NextResponse.json({ ok: true, missing: true });
  }

  const playbackId = playbackIdFromAsset(body.data.playback_ids);
  await finalizeVideoUpload(upload.id, upload.personId, {
    assetId: body.data.id,
    durationSeconds: body.data.duration,
    playbackId: playbackId ?? undefined,
    trustClientMetadata: true,
  });

  return NextResponse.json({ ok: true });
}
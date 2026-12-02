import { prisma } from "@/lib/db";
import { getMediaCapsForProducer } from "@/lib/media/caps";
import {
  deleteMuxAsset,
  fetchMuxAssetDurationSeconds,
} from "@/lib/media/mux-client";

export async function finalizeVideoUpload(
  uploadId: string,
  producerId: string,
  options?: { durationSeconds?: number; assetId?: string; playbackId?: string },
): Promise<{ ok: true } | { ok: false; error: string; status: number }> {
  const upload = await prisma.mediaUpload.findFirst({
    where: {
      id: uploadId,
      personId: producerId,
      kind: { in: ["video", "producer_profile_video"] },
    },
  });
  if (!upload) {
    return { ok: false, error: "Upload not found", status: 404 };
  }
  if (upload.status === "ready") {
    return { ok: true };
  }

  const caps = await getMediaCapsForProducer(producerId);
  const assetId = options?.assetId ?? upload.sourceUrl;
  const duration =
    options?.durationSeconds ??
    ((await fetchMuxAssetDurationSeconds(assetId)) ?? null);

  if (duration == null || Number.isNaN(duration)) {
    await prisma.mediaUpload.update({
      where: { id: uploadId },
      data: { status: "failed" },
    });
    return { ok: false, error: "Could not verify video duration", status: 422 };
  }

  if (duration > caps.maxVideoSeconds) {
    await deleteMuxAsset(assetId);
    await prisma.mediaUpload.update({
      where: { id: uploadId },
      data: { status: "failed" },
    });
    return {
      ok: false,
      error: `Video exceeds ${caps.maxVideoSeconds}s plan limit`,
      status: 422,
    };
  }

  const playbackId =
    options?.playbackId ??
    process.env.MUX_MOCK_PLAYBACK_ID ??
    `mock-playback-${uploadId}`;
  const streamUrl = `https://stream.mux.com/${playbackId}.m3u8`;
  const posterUrl = `https://image.mux.com/${playbackId}/thumbnail.webp`;

  await prisma.mediaUpload.update({
    where: { id: uploadId },
    data: {
      status: "ready",
      sourceUrl: assetId,
      processedUrl: streamUrl,
      posterUrl,
      readyAt: new Date(),
    },
  });
  return { ok: true };
}
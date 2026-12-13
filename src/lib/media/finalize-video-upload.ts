import { prisma } from "@/lib/db";
import { getMediaCapsForProducer } from "@/lib/media/caps";
import {
  deleteMuxAsset,
  fetchMuxAssetDurationSeconds,
  fetchMuxAssetPlaybackId,
  resolveMuxAssetId,
} from "@/lib/media/mux-client";
import { isMuxConfigured } from "@/lib/media/storage-config";
import { isProductionRuntime } from "@/lib/runtime-env";

export type FinalizeVideoUploadOptions = {
  durationSeconds?: number;
  assetId?: string;
  playbackId?: string;
  /** Set when metadata is from a verified Mux webhook (not the browser). */
  trustClientMetadata?: boolean;
};

export async function finalizeVideoUpload(
  uploadId: string,
  producerId: string,
  options?: FinalizeVideoUploadOptions,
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
  const allowClientMetadata =
    options?.trustClientMetadata === true ||
    (!isProductionRuntime() && !isMuxConfigured());

  let assetId = options?.assetId ?? upload.sourceUrl;
  if (!allowClientMetadata || !options?.assetId) {
    const resolved = await resolveMuxAssetId(assetId);
    if (resolved) {
      assetId = resolved;
    }
  }

  const duration =
    allowClientMetadata && options?.durationSeconds != null
      ? options.durationSeconds
      : ((await fetchMuxAssetDurationSeconds(assetId)) ?? null);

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

  const muxPlaybackId = await fetchMuxAssetPlaybackId(assetId);
  const trustedPlaybackId =
    options?.trustClientMetadata || allowClientMetadata
      ? options?.playbackId
      : undefined;
  const playbackId =
    trustedPlaybackId ??
    muxPlaybackId ??
    process.env.MUX_MOCK_PLAYBACK_ID ??
    `mock-playback-${uploadId}`;

  if (
    !trustedPlaybackId &&
    !muxPlaybackId &&
    isProductionRuntime() &&
    isMuxConfigured()
  ) {
    await prisma.mediaUpload.update({
      where: { id: uploadId },
      data: { status: "failed" },
    });
    return {
      ok: false,
      error: "Could not verify video playback",
      status: 422,
    };
  }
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
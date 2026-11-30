import Mux from "@mux/mux-node";

import { isMuxConfigured } from "@/lib/media/storage-config";

let muxClient: Mux | null = null;

export function getMuxClient(): Mux | null {
  if (!isMuxConfigured()) return null;
  if (!muxClient) {
    muxClient = new Mux({
      tokenId: process.env.MUX_TOKEN_ID,
      tokenSecret: process.env.MUX_TOKEN_SECRET,
    });
  }
  return muxClient;
}

export type MuxDirectUploadResult = {
  uploadId: string;
  uploadUrl: string;
};

export async function createMuxDirectUpload(): Promise<MuxDirectUploadResult> {
  const mux = getMuxClient();
  if (!mux) {
    const mockId = `mock-upload-${Date.now()}`;
    return {
      uploadId: mockId,
      uploadUrl: `/api/media/mux/mock-upload/${mockId}`,
    };
  }
  const upload = await mux.video.uploads.create({
    cors_origin: process.env.MUX_CORS_ORIGIN ?? "*",
    new_asset_settings: {
      playback_policy: ["public"],
      mp4_support: "standard",
    },
  });
  if (!upload.url) {
    throw new Error("Mux direct upload URL missing");
  }
  return {
    uploadId: upload.id,
    uploadUrl: upload.url,
  };
}

export async function deleteMuxAsset(assetId: string): Promise<void> {
  const mux = getMuxClient();
  if (!mux) return;
  try {
    await mux.video.assets.delete(assetId);
  } catch (error) {
    console.warn("mux asset delete failed", assetId, error);
  }
}

export async function fetchMuxAssetDurationSeconds(
  assetId: string,
): Promise<number | null> {
  const mux = getMuxClient();
  if (!mux) {
    const mock = process.env.MUX_MOCK_DURATION_SECONDS;
    return mock ? Number.parseInt(mock, 10) : 30;
  }
  const asset = await mux.video.assets.retrieve(assetId);
  return asset.duration ?? null;
}

export function playbackIdFromAsset(
  playbackIds: Array<{ id: string; policy?: string }> | undefined,
): string | null {
  const publicPlayback = playbackIds?.find((p) => p.policy === "public");
  return publicPlayback?.id ?? playbackIds?.[0]?.id ?? null;
}
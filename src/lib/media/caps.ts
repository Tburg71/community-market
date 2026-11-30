import { prisma } from "@/lib/db";
import { getEffectiveProducerTier } from "@/lib/producer/effective-tier";

export type MediaCaps = {
  maxImages: number;
  maxVideos: number;
  maxVideoSeconds: number;
  maxProcessedImageBytes: number;
};

export async function getMediaCapsForProducer(
  producerId: string,
): Promise<MediaCaps> {
  const [tier, config] = await Promise.all([
    getEffectiveProducerTier(producerId),
    prisma.systemConfig.findUnique({ where: { id: 1 } }),
  ]);
  const row = config ?? {
    mediaFreeMaxImages: 6,
    mediaFreeMaxVideos: 1,
    mediaFreeMaxVideoSeconds: 60,
    mediaPaidMaxImages: 12,
    mediaPaidMaxVideos: 3,
    mediaPaidMaxVideoSeconds: 180,
    maxProcessedImageBytes: 8_000_000,
  };
  if (tier === "paid") {
    return {
      maxImages: row.mediaPaidMaxImages,
      maxVideos: row.mediaPaidMaxVideos,
      maxVideoSeconds: row.mediaPaidMaxVideoSeconds,
      maxProcessedImageBytes: row.maxProcessedImageBytes,
    };
  }
  return {
    maxImages: row.mediaFreeMaxImages,
    maxVideos: row.mediaFreeMaxVideos,
    maxVideoSeconds: row.mediaFreeMaxVideoSeconds,
    maxProcessedImageBytes: row.maxProcessedImageBytes,
  };
}

export function countMediaByKind(
  uploadIds: string[],
  kinds: Map<string, "image" | "video">,
): { images: number; videos: number } {
  let images = 0;
  let videos = 0;
  for (const id of uploadIds) {
    const kind = kinds.get(id);
    if (kind === "image") images += 1;
    if (kind === "video") videos += 1;
  }
  return { images, videos };
}
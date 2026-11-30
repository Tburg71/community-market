import type { Prisma } from "@prisma/client";

import { getMediaCapsForProducer } from "@/lib/media/caps";
import { parseImageVariantUrls } from "@/lib/media/image-variants";

export async function syncProductMediaFromUploads(
  tx: Prisma.TransactionClient,
  productId: string,
  producerId: string,
  mediaUploadIds: string[],
): Promise<{ ok: true } | { ok: false; error: string; status: number }> {
  if (mediaUploadIds.length === 0) {
    await tx.productMedia.deleteMany({ where: { productId } });
    await tx.mediaUpload.updateMany({
      where: { productId, personId: producerId },
      data: { productId: null },
    });
    return { ok: true };
  }

  const uploads = await tx.mediaUpload.findMany({
    where: {
      id: { in: mediaUploadIds },
      personId: producerId,
      status: "ready",
      kind: { in: ["image", "video"] },
    },
  });
  if (uploads.length !== mediaUploadIds.length) {
    return {
      ok: false,
      error: "One or more media uploads are missing or not ready",
      status: 422,
    };
  }

  const caps = await getMediaCapsForProducer(producerId);
  const imageCount = uploads.filter((u) => u.kind === "image").length;
  const videoCount = uploads.filter((u) => u.kind === "video").length;
  if (imageCount > caps.maxImages || videoCount > caps.maxVideos) {
    return {
      ok: false,
      error: "Media exceeds plan caps",
      status: 422,
    };
  }

  await tx.productMedia.deleteMany({ where: { productId } });
  await tx.mediaUpload.updateMany({
    where: { productId, personId: producerId },
    data: { productId: null },
  });

  const rows = mediaUploadIds.map((uploadId, index) => {
    const upload = uploads.find((u) => u.id === uploadId);
    if (!upload) {
      throw new Error("upload missing after validation");
    }
    if (upload.kind === "image") {
      const urls = parseImageVariantUrls(upload.processedUrl);
      const hero = urls?.hero ?? upload.sourceUrl;
      return {
        productId,
        kind: "image" as const,
        url: hero,
        posterUrl: null,
        position: index,
      };
    }
    return {
      productId,
      kind: "video" as const,
      url: upload.processedUrl ?? upload.sourceUrl,
      posterUrl: upload.posterUrl,
      position: index,
    };
  });

  await tx.productMedia.createMany({ data: rows });
  await tx.mediaUpload.updateMany({
    where: { id: { in: mediaUploadIds } },
    data: { productId },
  });

  return { ok: true };
}
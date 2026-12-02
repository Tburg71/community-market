import { prisma } from "@/lib/db";
import { getMediaCapsForProducer } from "@/lib/media/caps";
import {
  generateImageVariants,
  serializeImageVariantUrls,
} from "@/lib/media/image-variants";
import {
  extractObjectKeyFromPublicUrl,
  putObject,
  readObject,
} from "@/lib/media/object-storage";

export async function processReadyImageUpload(
  uploadId: string,
  producerId: string,
): Promise<{ ok: true } | { ok: false; error: string; status: number }> {
  const upload = await prisma.mediaUpload.findFirst({
    where: {
      id: uploadId,
      personId: producerId,
      kind: { in: ["image", "producer_logo"] },
    },
  });
  if (!upload) {
    return { ok: false, error: "Upload not found", status: 404 };
  }
  if (upload.status !== "pending" && upload.status !== "processing") {
    return { ok: false, error: "Upload already processed", status: 409 };
  }

  const caps = await getMediaCapsForProducer(producerId);
  if (upload.bytes != null && upload.bytes > caps.maxProcessedImageBytes) {
    await prisma.mediaUpload.update({
      where: { id: uploadId },
      data: { status: "failed" },
    });
    return { ok: false, error: "Image exceeds max processed size", status: 422 };
  }

  await prisma.mediaUpload.update({
    where: { id: uploadId },
    data: { status: "processing" },
  });

  const objectKey = extractObjectKeyFromPublicUrl(upload.sourceUrl);
  if (!objectKey) {
    await prisma.mediaUpload.update({
      where: { id: uploadId },
      data: { status: "failed" },
    });
    return { ok: false, error: "Invalid source URL", status: 422 };
  }

  let sourceBuffer: Buffer;
  try {
    sourceBuffer = await readObject(objectKey);
  } catch (error) {
    console.error("process image read failed", uploadId, error);
    await prisma.mediaUpload.update({
      where: { id: uploadId },
      data: { status: "failed" },
    });
    return { ok: false, error: "Could not read uploaded file", status: 422 };
  }

  try {
    const variants = await generateImageVariants(sourceBuffer);
    const prefix = `products/${producerId}/${uploadId}`;
    const thumbWebp = await putObject(
      `${prefix}/thumb.webp`,
      variants.thumb.webp,
      "image/webp",
    );
    const cardWebp = await putObject(
      `${prefix}/card.webp`,
      variants.card.webp,
      "image/webp",
    );
    const heroWebp = await putObject(
      `${prefix}/hero.webp`,
      variants.hero.webp,
      "image/webp",
    );
    const thumbAvif = await putObject(
      `${prefix}/thumb.avif`,
      variants.thumb.avif,
      "image/avif",
    );
    const cardAvif = await putObject(
      `${prefix}/card.avif`,
      variants.card.avif,
      "image/avif",
    );
    const heroAvif = await putObject(
      `${prefix}/hero.avif`,
      variants.hero.avif,
      "image/avif",
    );

    const processed = serializeImageVariantUrls({
      thumb: thumbWebp,
      card: cardWebp,
      hero: heroWebp,
      avif: { thumb: thumbAvif, card: cardAvif, hero: heroAvif },
    });

    await prisma.mediaUpload.update({
      where: { id: uploadId },
      data: {
        status: "ready",
        processedUrl: processed,
        readyAt: new Date(),
      },
    });
    return { ok: true };
  } catch (error) {
    console.error("process image variants failed", uploadId, error);
    await prisma.mediaUpload.update({
      where: { id: uploadId },
      data: { status: "failed" },
    });
    return { ok: false, error: "Image processing failed", status: 500 };
  }
}
import { prisma } from "@/lib/db";
import {
  generateImageVariants,
  serializeImageVariantUrls,
} from "@/lib/media/image-variants";
import {
  extractObjectKeyFromPublicUrl,
  putObject,
  readObject,
} from "@/lib/media/object-storage";

export async function getMaxProcessedProblemReportScreenshotBytes(): Promise<number> {
  const config = await prisma.systemConfig.findUnique({
    where: { id: 1 },
    select: { maxProcessedImageBytes: true },
  });
  return config?.maxProcessedImageBytes ?? 8_000_000;
}

export async function processReadyProblemReportScreenshotUpload(
  uploadId: string,
  personId: string,
): Promise<{ ok: true } | { ok: false; error: string; status: number }> {
  const upload = await prisma.mediaUpload.findFirst({
    where: {
      id: uploadId,
      personId,
      kind: "problem_report_screenshot",
    },
  });
  if (!upload) {
    return { ok: false, error: "Upload not found", status: 404 };
  }
  if (upload.status !== "pending" && upload.status !== "processing") {
    return { ok: false, error: "Upload already processed", status: 409 };
  }

  const maxProcessedBytes = await getMaxProcessedProblemReportScreenshotBytes();
  if (upload.bytes != null && upload.bytes > maxProcessedBytes) {
    await prisma.mediaUpload.update({
      where: { id: uploadId },
      data: { status: "failed" },
    });
    return {
      ok: false,
      error: "Screenshot exceeds max processed size",
      status: 422,
    };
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
    console.error("process problem report screenshot read failed", uploadId, error);
    await prisma.mediaUpload.update({
      where: { id: uploadId },
      data: { status: "failed" },
    });
    return { ok: false, error: "Could not read uploaded file", status: 422 };
  }

  try {
    const variants = await generateImageVariants(sourceBuffer);
    if (variants.hero.webp.length > maxProcessedBytes) {
      await prisma.mediaUpload.update({
        where: { id: uploadId },
        data: { status: "failed" },
      });
      return {
        ok: false,
        error: "Screenshot exceeds max processed size",
        status: 422,
      };
    }

    const prefix = `problem-reports/${personId}/${uploadId}`;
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
        bytes: variants.hero.webp.length,
      },
    });

    return { ok: true };
  } catch (error) {
    console.error("process problem report screenshot variants failed", uploadId, error);
    await prisma.mediaUpload.update({
      where: { id: uploadId },
      data: { status: "failed" },
    });
    return { ok: false, error: "Screenshot processing failed", status: 500 };
  }
}
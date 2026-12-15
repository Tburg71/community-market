import type { MediaUpload } from "@prisma/client";

import { prisma } from "@/lib/db";
import { parseImageVariantUrls } from "@/lib/media/image-variants";
import { deleteMuxAsset } from "@/lib/media/mux-client";
import {
  deleteObject,
  extractObjectKeyFromPublicUrl as r2KeyFromUrl,
} from "@/lib/media/object-storage";

const ORPHAN_AGE_MS = 24 * 60 * 60 * 1000;

function publicUrlsForImageUpload(row: MediaUpload): string[] {
  const urls = new Set<string>();
  urls.add(row.sourceUrl);
  const variants = parseImageVariantUrls(row.processedUrl);
  if (variants) {
    urls.add(variants.thumb);
    urls.add(variants.card);
    urls.add(variants.hero);
    urls.add(variants.avif.thumb);
    urls.add(variants.avif.card);
    urls.add(variants.avif.hero);
  }
  return [...urls];
}

async function deleteImageUploadObjects(row: MediaUpload): Promise<void> {
  for (const url of publicUrlsForImageUpload(row)) {
    const key = r2KeyFromUrl(url);
    if (key) await deleteObject(key).catch(() => undefined);
  }
}

async function isPaymentQrUploadReferenced(row: MediaUpload): Promise<boolean> {
  if (row.kind !== "qr") return false;
  const urls = publicUrlsForImageUpload(row);
  const hit = await prisma.paymentQR.findFirst({
    where: { qrImageUrl: { in: urls } },
    select: { id: true },
  });
  return hit != null;
}

async function isProblemReportScreenshotReferenced(
  row: MediaUpload,
): Promise<boolean> {
  if (row.kind !== "problem_report_screenshot") return false;
  const hit = await prisma.problemReport.findFirst({
    where: { screenshotMediaUploadId: row.id },
    select: { id: true },
  });
  return hit != null;
}

export async function cleanupOrphanedMediaUploads(
  now: Date = new Date(),
): Promise<{ cleaned: number }> {
  const cutoff = new Date(now.getTime() - ORPHAN_AGE_MS);
  const orphans = await prisma.mediaUpload.findMany({
    where: {
      productId: null,
      createdAt: { lt: cutoff },
      status: { in: ["pending", "processing", "ready", "failed"] },
    },
    take: 200,
  });

  let cleaned = 0;
  for (const row of orphans) {
    if (
      row.kind === "image" ||
      row.kind === "producer_logo" ||
      row.kind === "qr" ||
      row.kind === "problem_report_screenshot"
    ) {
      if (row.kind === "qr" && (await isPaymentQrUploadReferenced(row))) {
        continue;
      }
      if (
        row.kind === "problem_report_screenshot" &&
        (await isProblemReportScreenshotReferenced(row))
      ) {
        continue;
      }
      await deleteImageUploadObjects(row);
    } else if (row.kind === "video" && row.sourceUrl) {
      await deleteMuxAsset(row.sourceUrl);
    }

    await prisma.mediaUpload.update({
      where: { id: row.id },
      data: { status: "orphaned" },
    });
    cleaned += 1;
  }

  return { cleaned };
}
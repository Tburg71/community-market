import { prisma } from "@/lib/db";
import { deleteMuxAsset } from "@/lib/media/mux-client";
import {
  deleteObject,
  extractObjectKeyFromPublicUrl as r2KeyFromUrl,
} from "@/lib/media/object-storage";

const ORPHAN_AGE_MS = 24 * 60 * 60 * 1000;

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
    if (row.kind === "image") {
      const sourceKey = r2KeyFromUrl(row.sourceUrl);
      if (sourceKey) await deleteObject(sourceKey).catch(() => undefined);
      const parsed = row.processedUrl ? JSON.parse(row.processedUrl) as Record<string, unknown> : null;
      if (parsed && typeof parsed === "object") {
        for (const value of Object.values(parsed)) {
          if (typeof value === "string") {
            const key = r2KeyFromUrl(value);
            if (key) await deleteObject(key).catch(() => undefined);
          } else if (value && typeof value === "object") {
            for (const nested of Object.values(value as Record<string, string>)) {
              const key = r2KeyFromUrl(nested);
              if (key) await deleteObject(key).catch(() => undefined);
            }
          }
        }
      }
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
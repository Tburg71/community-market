import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/db", () => ({
  prisma: {
    mediaUpload: {
      findMany: vi.fn(),
      update: vi.fn(),
    },
    paymentQR: { findFirst: vi.fn() },
  },
}));

vi.mock("@/lib/media/object-storage", () => ({
  deleteObject: vi.fn().mockResolvedValue(undefined),
  extractObjectKeyFromPublicUrl: vi.fn((url: string) =>
    url.includes("://") ? `key-${url}` : null,
  ),
}));

vi.mock("@/lib/media/mux-client", () => ({
  deleteMuxAsset: vi.fn().mockResolvedValue(undefined),
}));

import { prisma } from "@/lib/db";
import { deleteMuxAsset } from "@/lib/media/mux-client";
import { deleteObject } from "@/lib/media/object-storage";

import { cleanupOrphanedMediaUploads } from "./orphan-cleanup";

describe("cleanupOrphanedMediaUploads (UC-S-14)", () => {
  const now = new Date("2026-06-15T12:00:00.000Z");

  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(prisma.mediaUpload.update).mockResolvedValue({} as never);
    vi.mocked(prisma.paymentQR.findFirst).mockResolvedValue(null);
  });

  it("marks old unlinked image uploads orphaned and deletes storage objects", async () => {
    vi.mocked(prisma.mediaUpload.findMany).mockResolvedValue([
      {
        id: "media_1",
        kind: "image",
        productId: null,
        createdAt: new Date(now.getTime() - 25 * 60 * 60 * 1000),
        status: "ready",
        sourceUrl: "https://cdn.example.test/uploads/a.webp",
        processedUrl: null,
      },
    ] as never);

    const result = await cleanupOrphanedMediaUploads(now);

    expect(result.cleaned).toBe(1);
    expect(deleteObject).toHaveBeenCalled();
    expect(prisma.mediaUpload.update).toHaveBeenCalledWith({
      where: { id: "media_1" },
      data: { status: "orphaned" },
    });
  });

  it("deletes Mux assets for orphaned videos", async () => {
    vi.mocked(prisma.mediaUpload.findMany).mockResolvedValue([
      {
        id: "media_vid",
        kind: "video",
        productId: null,
        createdAt: new Date(now.getTime() - 30 * 60 * 60 * 1000),
        status: "ready",
        sourceUrl: "mux_asset_123",
        processedUrl: null,
      },
    ] as never);

    const result = await cleanupOrphanedMediaUploads(now);

    expect(result.cleaned).toBe(1);
    expect(deleteMuxAsset).toHaveBeenCalledWith("mux_asset_123");
  });

  it("skips payment QR uploads still referenced on a producer profile", async () => {
    vi.mocked(prisma.mediaUpload.findMany).mockResolvedValue([
      {
        id: "media_qr",
        kind: "qr",
        productId: null,
        createdAt: new Date(now.getTime() - 30 * 60 * 60 * 1000),
        status: "ready",
        sourceUrl: "https://cdn.example.test/qr/x.webp",
        processedUrl: null,
      },
    ] as never);
    vi.mocked(prisma.paymentQR.findFirst).mockResolvedValue({ id: "pqr_1" } as never);

    const result = await cleanupOrphanedMediaUploads(now);

    expect(result.cleaned).toBe(0);
    expect(deleteObject).not.toHaveBeenCalled();
    expect(prisma.mediaUpload.update).not.toHaveBeenCalled();
  });
});
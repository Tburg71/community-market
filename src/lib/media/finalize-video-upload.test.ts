import { beforeEach, describe, expect, it, vi } from "vitest";

const { findFirst, update } = vi.hoisted(() => ({
  findFirst: vi.fn(),
  update: vi.fn(),
}));

vi.mock("@/lib/db", () => ({
  prisma: {
    mediaUpload: {
      findFirst,
      update,
    },
  },
}));

vi.mock("@/lib/media/caps", () => ({
  getMediaCapsForProducer: vi.fn().mockResolvedValue({
    maxImages: 6,
    maxVideos: 1,
    maxVideoSeconds: 60,
    maxProcessedImageBytes: 8_000_000,
  }),
}));

vi.mock("@/lib/media/mux-client", () => ({
  fetchMuxAssetDurationSeconds: vi.fn(),
  fetchMuxAssetPlaybackId: vi.fn().mockResolvedValue("playback-test"),
  resolveMuxAssetId: vi.fn(async (id: string) => id),
  deleteMuxAsset: vi.fn(),
}));

import { fetchMuxAssetDurationSeconds } from "@/lib/media/mux-client";
import { finalizeVideoUpload } from "@/lib/media/finalize-video-upload";

describe("finalizeVideoUpload", () => {
  beforeEach(() => {
    findFirst.mockReset();
    update.mockReset();
  });

  it("marks upload failed when duration exceeds free cap", async () => {
    findFirst.mockResolvedValue({
      id: "up1",
      personId: "p1",
      kind: "video",
      status: "pending",
      sourceUrl: "asset-1",
    });
    vi.mocked(fetchMuxAssetDurationSeconds).mockResolvedValue(90);

    const result = await finalizeVideoUpload("up1", "p1");
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.status).toBe(422);
    }
    expect(update).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ status: "failed" }),
      }),
    );
  });

  it("accepts producer profile video within cap", async () => {
    findFirst.mockResolvedValue({
      id: "up3",
      personId: "p1",
      kind: "producer_profile_video",
      status: "pending",
      sourceUrl: "asset-3",
    });
    vi.mocked(fetchMuxAssetDurationSeconds).mockResolvedValue(55);

    const result = await finalizeVideoUpload("up3", "p1");
    expect(result.ok).toBe(true);
  });

  it("accepts video within cap", async () => {
    findFirst.mockResolvedValue({
      id: "up2",
      personId: "p1",
      kind: "video",
      status: "pending",
      sourceUrl: "asset-2",
    });
    vi.mocked(fetchMuxAssetDurationSeconds).mockResolvedValue(45);

    const result = await finalizeVideoUpload("up2", "p1");
    expect(result.ok).toBe(true);
    expect(update).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ status: "ready" }),
      }),
    );
  });
});
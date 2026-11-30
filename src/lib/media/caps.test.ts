import { describe, expect, it, vi } from "vitest";

vi.mock("@/lib/db", () => ({
  prisma: {
    systemConfig: {
      findUnique: vi.fn().mockResolvedValue({
        mediaFreeMaxImages: 6,
        mediaFreeMaxVideos: 1,
        mediaFreeMaxVideoSeconds: 60,
        mediaPaidMaxImages: 12,
        mediaPaidMaxVideos: 3,
        mediaPaidMaxVideoSeconds: 180,
        maxProcessedImageBytes: 8_000_000,
      }),
    },
  },
}));

vi.mock("@/lib/producer/effective-tier", () => ({
  getEffectiveProducerTier: vi.fn().mockResolvedValue("free"),
}));

import { getMediaCapsForProducer } from "@/lib/media/caps";

describe("media caps", () => {
  it("returns free tier defaults", async () => {
    const caps = await getMediaCapsForProducer("producer-1");
    expect(caps.maxImages).toBe(6);
    expect(caps.maxVideos).toBe(1);
    expect(caps.maxVideoSeconds).toBe(60);
  });
});
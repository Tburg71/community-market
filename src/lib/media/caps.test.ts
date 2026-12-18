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

vi.mock("@/lib/producer/capacity-limits", () => ({
  loadProducerPlanSnapshot: vi.fn().mockResolvedValue({
    tier: "free",
    paidThrough: null,
    sponsorThrough: null,
  }),
  computeHasElevatedProducerLimits: vi.fn().mockReturnValue(false),
}));

import {
  computeHasElevatedProducerLimits,
  loadProducerPlanSnapshot,
} from "@/lib/producer/capacity-limits";

import { getMediaCapsForProducer } from "@/lib/media/caps";

describe("media caps", () => {
  it("returns free tier defaults", async () => {
    const caps = await getMediaCapsForProducer("producer-1");
    expect(caps.maxImages).toBe(6);
    expect(caps.maxVideos).toBe(1);
    expect(caps.maxVideoSeconds).toBe(60);
  });

  it("returns paid media caps when sponsor elevates limits", async () => {
    vi.mocked(loadProducerPlanSnapshot).mockResolvedValue({
      tier: "free",
      paidThrough: null,
      sponsorThrough: new Date("2099-01-01"),
    });
    vi.mocked(computeHasElevatedProducerLimits).mockReturnValue(true);

    const caps = await getMediaCapsForProducer("producer-1");
    expect(caps.maxImages).toBe(12);
    expect(caps.maxVideos).toBe(3);
    expect(caps.maxVideoSeconds).toBe(180);
  });
});
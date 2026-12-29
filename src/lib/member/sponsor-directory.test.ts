import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  personFindMany: vi.fn(),
}));

vi.mock("@/lib/db", () => ({
  prisma: {
    person: {
      findMany: mocks.personFindMany,
    },
  },
}));

import { loadSponsorDirectory } from "./sponsor-directory";

const now = new Date("2026-06-15T12:00:00.000Z");
const future = new Date("2026-07-01T00:00:00.000Z");

describe("loadSponsorDirectory", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("maps visible sponsors with groupings and slugs", async () => {
    mocks.personFindMany.mockResolvedValue([
      {
        email: "live@example.com",
        displayName: "Berry Farm",
        producerProfile: {
          slug: "berry-farm",
          tagline: "Seasonal berries",
          logoMediaUpload: {
            processedUrl: "https://cdn.example/logo.webp",
            sourceUrl: null,
          },
        },
        producerPlan: {
          tier: "free",
          paidThrough: null,
          sponsorThrough: future,
        },
        products: [{ grouping: "food" }, { grouping: "livestock" }],
      },
    ]);

    const entries = await loadSponsorDirectory(now);
    expect(entries).toEqual([
      {
        slug: "berry-farm",
        displayName: "Berry Farm",
        tagline: "Seasonal berries",
        groupings: ["food", "livestock"],
        logoUrl: "https://cdn.example/logo.webp",
      },
    ]);
    expect(mocks.personFindMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          producerPlan: {
            OR: [
              { sponsorThrough: { gt: now } },
              { tier: "paid", paidThrough: { gt: now } },
            ],
          },
        }),
      }),
    );
  });

  it("drops rows that fail sponsor visibility guard", async () => {
    mocks.personFindMany.mockResolvedValue([
      {
        email: "live@example.com",
        displayName: "Stale Sponsor",
        producerProfile: {
          slug: "stale",
          tagline: null,
          logoMediaUpload: null,
        },
        producerPlan: {
          tier: "paid",
          paidThrough: new Date("2026-01-01T00:00:00.000Z"),
          sponsorThrough: null,
        },
        products: [],
      },
    ]);

    const entries = await loadSponsorDirectory(now);
    expect(entries).toEqual([]);
  });
});
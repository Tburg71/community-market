import { beforeEach, describe, expect, it, vi } from "vitest";

const { profileFindUnique, redirectFindUnique } = vi.hoisted(() => ({
  profileFindUnique: vi.fn(),
  redirectFindUnique: vi.fn(),
}));

vi.mock("@/lib/db", () => ({
  prisma: {
    person: { findUnique: vi.fn() },
    producerProfile: {
      findUnique: profileFindUnique,
      findFirst: vi.fn(),
      create: vi.fn(),
      update: vi.fn(),
    },
    producerProfileSlugRedirect: {
      findUnique: redirectFindUnique,
      upsert: vi.fn(),
    },
    $transaction: vi.fn(),
  },
}));

import {
  ProducerProfileError,
  resolveProducerSlug,
} from "@/lib/producer-profile/service";

describe("resolveProducerSlug", () => {
  beforeEach(() => {
    profileFindUnique.mockReset();
    redirectFindUnique.mockReset();
  });

  it("returns profile when slug matches", async () => {
    profileFindUnique.mockResolvedValue({ personId: "p1", slug: "river-farm" });

    const resolved = await resolveProducerSlug("river-farm");
    expect(resolved).toEqual({
      kind: "profile",
      personId: "p1",
      canonicalSlug: "river-farm",
    });
  });

  it("resolves legacy slug via redirect", async () => {
    profileFindUnique
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce({ slug: "new-name" });
    redirectFindUnique.mockResolvedValue({ personId: "p1" });

    const resolved = await resolveProducerSlug("old-name");
    expect(resolved).toEqual({
      kind: "redirect",
      personId: "p1",
      canonicalSlug: "new-name",
    });
  });
});

describe("updateProducerProfile slug collision", () => {
  it("exports ProducerProfileError for collision responses", () => {
    const err = new ProducerProfileError("Slug is already taken", 422);
    expect(err.status).toBe(422);
    expect(err.message).toContain("taken");
  });
});
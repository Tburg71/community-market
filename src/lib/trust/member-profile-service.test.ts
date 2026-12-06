import { describe, expect, it, vi } from "vitest";

import { loadMemberPublicProfile } from "./member-profile-service";

const findUnique = vi.fn();

vi.mock("@/lib/db", () => ({
  prisma: {
    person: {
      findUnique: (...args: unknown[]) => findUnique(...args),
    },
  },
}));

describe("loadMemberPublicProfile", () => {
  it("returns badge tier only, no private fields (UC-SC-127)", async () => {
    findUnique.mockResolvedValue({
      id: "person_1",
      displayName: "Alex",
      trustBadgeTier: "established",
      createdAt: new Date("2026-01-15T12:00:00.000Z"),
    });

    const profile = await loadMemberPublicProfile("viewer_1", "person_1");
    expect(profile).toMatchObject({
      displayName: "Alex",
      trustBadgeTier: "established",
    });
    expect(profile).not.toHaveProperty("phone");
    expect(profile).not.toHaveProperty("email");
    expect(profile).not.toHaveProperty("feedbackText");
  });
});
import { describe, expect, it, vi } from "vitest";

vi.mock("@/lib/auth", () => ({
  auth: vi.fn(),
}));

vi.mock("@/lib/roles", () => ({
  hasAdminAccess: () => true,
}));

import { auth } from "@/lib/auth";

import { requireFounder } from "./admin-auth";

describe("requireFounder for SystemConfig", () => {
  it("returns 403 for admin without founder role", async () => {
    vi.mocked(auth).mockResolvedValue({
      user: { id: "admin_1", roles: ["admin", "member"] },
    } as never);

    const result = await requireFounder();
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.response.status).toBe(403);
    }
  });

  it("allows founder", async () => {
    vi.mocked(auth).mockResolvedValue({
      user: { id: "founder_1", roles: ["founder", "admin", "member"] },
    } as never);

    const result = await requireFounder();
    expect(result.ok).toBe(true);
  });
});
import { describe, expect, it, vi } from "vitest";

vi.mock("@/lib/auth", () => ({
  auth: vi.fn(),
}));

vi.mock("@/lib/roles", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/roles")>();
  return { hasAdminAccess: actual.hasAdminAccess };
});

import { auth } from "@/lib/auth";

import { requireAdmin, requireFounder } from "./admin-auth";

describe("requireFounder for SystemConfig", () => {
  it("returns 403 for admin without founder role (UC-SC-82)", async () => {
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

describe("requireAdmin for user management routes", () => {
  it("returns 403 when the session is not an admin (UC-SC-87)", async () => {
    vi.mocked(auth).mockResolvedValue({
      user: { id: "member_1", roles: ["member", "producer"] },
    } as never);

    const result = await requireAdmin();
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.response.status).toBe(403);
    }
  });
});
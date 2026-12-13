import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/api/admin-auth", () => ({
  requireAdmin: vi.fn(),
}));

vi.mock("@/lib/admin/user-management/service", () => ({
  listAdminUsers: vi.fn(),
}));

import { requireAdmin } from "@/lib/api/admin-auth";
import { listAdminUsers } from "@/lib/admin/user-management/service";

import { GET } from "./route";

describe("GET /api/admin/users pagination contract", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(requireAdmin).mockResolvedValue({ ok: true } as never);
    vi.mocked(listAdminUsers).mockResolvedValue({
      users: [
        {
          id: "user_1",
          displayName: "Ada",
          email: "ada@example.com",
          postalCode: "60601",
          roles: ["member"],
          createdAt: new Date("2026-01-15T00:00:00.000Z"),
          removed: false,
          producerSlug: null,
          orderCountAsMember: 4,
        },
      ],
      nextCursor: "user_1",
      totalCount: 120,
    });
  });

  it("forwards search, filter, status, and trimmed cursor", async () => {
    const response = await GET(
      new Request(
        "https://example.test/api/admin/users?q=ada&filter=producers&status=removed&cursor=  user_prev  ",
      ),
    );

    expect(response.status).toBe(200);
    expect(listAdminUsers).toHaveBeenCalledWith({
      search: "ada",
      filter: "producers",
      status: "removed",
      cursor: "user_prev",
    });

    const body = (await response.json()) as {
      users: { createdAt: string }[];
      nextCursor: string | null;
      totalCount: number;
    };
    expect(body.totalCount).toBe(120);
    expect(body.nextCursor).toBe("user_1");
    expect(body.users[0]?.createdAt).toBe("2026-01-15T00:00:00.000Z");
  });

  it("uses default filter and active status when params omitted", async () => {
    await GET(new Request("https://example.test/api/admin/users"));

    expect(listAdminUsers).toHaveBeenCalledWith({
      search: "",
      filter: "all",
      status: "active",
      cursor: undefined,
    });
  });
});
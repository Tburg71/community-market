import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/api/admin-auth", () => ({
  requireAdmin: vi.fn(),
}));

vi.mock("@/lib/admin/problem-reports/queries", () => ({
  listAdminProblemReports: vi.fn(),
}));

import { requireAdmin } from "@/lib/api/admin-auth";
import { listAdminProblemReports } from "@/lib/admin/problem-reports/queries";

import { GET } from "./route";

describe("GET /api/admin/problem-reports", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(listAdminProblemReports).mockResolvedValue({
      items: [],
      nextCursor: null,
    });
  });

  it("returns 403 for non-admin", async () => {
    vi.mocked(requireAdmin).mockResolvedValue({
      ok: false,
      response: new Response(JSON.stringify({ error: "Forbidden" }), {
        status: 403,
      }),
    } as never);

    const response = await GET(
      new Request("https://example.test/api/admin/problem-reports"),
    );

    expect(response.status).toBe(403);
    expect(listAdminProblemReports).not.toHaveBeenCalled();
  });

  it("forwards status filter and cursor for admins", async () => {
    vi.mocked(requireAdmin).mockResolvedValue({ ok: true } as never);

    const response = await GET(
      new Request(
        "https://example.test/api/admin/problem-reports?status=open&cursor=page_2",
      ),
    );

    expect(response.status).toBe(200);
    expect(listAdminProblemReports).toHaveBeenCalledWith({
      status: "open",
      limit: undefined,
      cursor: "page_2",
    });
  });
});
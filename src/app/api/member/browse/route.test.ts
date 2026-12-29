import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/api/session-auth", () => ({
  requireSession: vi.fn(),
}));

vi.mock("@/lib/member/browse-service", () => ({
  loadMemberBrowseCatalog: vi.fn(),
}));

import { requireSession } from "@/lib/api/session-auth";
import { BROWSE_CATALOG_MAX_LIMIT } from "@/lib/member/browse-pagination";
import { loadMemberBrowseCatalog } from "@/lib/member/browse-service";

import { GET } from "./route";

describe("GET /api/member/browse pagination contract", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(requireSession).mockResolvedValue({
      ok: true,
      userId: "member_1",
    } as never);
    vi.mocked(loadMemberBrowseCatalog).mockResolvedValue({
      products: [],
      nextCursor: null,
      hasMore: false,
    } as never);
  });

  it("passes parsed limit and cursor to the browse service", async () => {
    const response = await GET(
      new Request(
        "https://example.test/api/member/browse?limit=12&cursor=prod_abc",
      ),
    );

    expect(response.status).toBe(200);
    expect(loadMemberBrowseCatalog).toHaveBeenCalledWith("member_1", {
      limit: 12,
      cursor: "prod_abc",
    });
  });

  it("rejects limit above catalog max", async () => {
    const response = await GET(
      new Request(
        `https://example.test/api/member/browse?limit=${BROWSE_CATALOG_MAX_LIMIT + 1}`,
      ),
    );

    expect(response.status).toBe(422);
    expect(loadMemberBrowseCatalog).not.toHaveBeenCalled();
  });

  it("rejects non-numeric limit", async () => {
    const response = await GET(
      new Request("https://example.test/api/member/browse?limit=abc"),
    );

    expect(response.status).toBe(422);
    expect(loadMemberBrowseCatalog).not.toHaveBeenCalled();
  });
});
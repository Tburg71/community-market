import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/api/admin-auth", () => ({
  requireAdmin: vi.fn(),
}));

vi.mock("@/lib/admin/override/queries", () => ({
  listAdminProducts: vi.fn(),
}));

import { requireAdmin } from "@/lib/api/admin-auth";
import { listAdminProducts } from "@/lib/admin/override/queries";

import { GET } from "./route";

describe("GET /api/admin/products", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(requireAdmin).mockResolvedValue({ ok: true } as never);
    vi.mocked(listAdminProducts).mockResolvedValue({
      items: [
        {
          id: "prod_1",
          name: "Eggs",
          status: "active",
          grouping: "food",
          producerId: "person_1",
          producerName: "Farm",
          thumbnailUrl: null,
          priceCents: 500,
          activeBatchCount: 2,
        },
      ],
      nextCursor: null,
      totalCount: 1,
    });
  });

  it("returns 403 when caller is not admin", async () => {
    vi.mocked(requireAdmin).mockResolvedValue({
      ok: false,
      response: new Response(JSON.stringify({ error: "Forbidden" }), {
        status: 403,
      }),
    } as never);

    const response = await GET(
      new Request("https://example.test/api/admin/products"),
    );
    expect(response.status).toBe(403);
    expect(listAdminProducts).not.toHaveBeenCalled();
  });

  it("forwards filters and trimmed cursor", async () => {
    const response = await GET(
      new Request(
        "https://example.test/api/admin/products?grouping=food&status=active&producerId=person_1&cursor=  prod_prev  ",
      ),
    );

    expect(response.status).toBe(200);
    expect(listAdminProducts).toHaveBeenCalledWith({
      grouping: "food",
      status: "active",
      producerId: "person_1",
      cursor: "prod_prev",
    });

    const body = (await response.json()) as { products: { id: string }[] };
    expect(body.products[0]?.id).toBe("prod_1");
  });
});
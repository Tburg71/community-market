import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/api/admin-auth", () => ({
  requireAdmin: vi.fn(),
}));

vi.mock("@/lib/admin/override/queries", () => ({
  listAdminOrders: vi.fn(),
}));

import { requireAdmin } from "@/lib/api/admin-auth";
import { listAdminOrders } from "@/lib/admin/override/queries";

import { GET } from "./route";

describe("GET /api/admin/orders pagination contract", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(requireAdmin).mockResolvedValue({ ok: true } as never);
    vi.mocked(listAdminOrders).mockResolvedValue({
      items: [],
      nextCursor: null,
      totalCount: 0,
    });
  });

  it("forwards trimmed cursor to listAdminOrders", async () => {
    const response = await GET(
      new Request("https://example.test/api/admin/orders?cursor=  ord_cursor  "),
    );

    expect(response.status).toBe(200);
    expect(listAdminOrders).toHaveBeenCalledWith({ cursor: "ord_cursor" });
    const body = (await response.json()) as {
      nextCursor: string | null;
      orders: unknown[];
    };
    expect(body.orders).toEqual([]);
    expect(body.nextCursor).toBeNull();
  });

  it("omits cursor when query param is blank", async () => {
    await GET(new Request("https://example.test/api/admin/orders?cursor="));

    expect(listAdminOrders).toHaveBeenCalledWith({ cursor: undefined });
  });
});
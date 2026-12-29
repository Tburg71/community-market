import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/api/admin-auth", () => ({
  requireAdmin: vi.fn(),
}));

vi.mock("@/lib/admin/override/queries", () => ({
  listAdminBatches: vi.fn(),
}));

import { requireAdmin } from "@/lib/api/admin-auth";
import { listAdminBatches } from "@/lib/admin/override/queries";

import { GET } from "./route";

describe("GET /api/admin/batches pagination contract", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(requireAdmin).mockResolvedValue({ ok: true } as never);
    vi.mocked(listAdminBatches).mockResolvedValue({
      items: [
        {
          id: "batch_1",
          status: "open",
          paused: false,
          productName: "Eggs",
          producerName: "Farm A",
          producerId: "prod_a",
          availableQuantity: 10,
          openAt: new Date("2026-06-01T10:00:00.000Z"),
          closeAt: new Date("2026-06-02T10:00:00.000Z"),
          orderCount: 3,
          canCancel: true,
        },
      ],
      nextCursor: "batch_1",
      totalCount: 80,
    });
  });

  it("forwards status filter and trimmed cursor", async () => {
    const response = await GET(
      new Request(
        "https://example.test/api/admin/batches?status=open&cursor=  batch_prev  ",
      ),
    );

    expect(response.status).toBe(200);
    expect(listAdminBatches).toHaveBeenCalledWith({
      status: "open",
      cursor: "batch_prev",
    });

    const body = (await response.json()) as {
      batches: { openAt: string; closeAt: string }[];
      nextCursor: string | null;
      totalCount: number;
    };
    expect(body.nextCursor).toBe("batch_1");
    expect(body.totalCount).toBe(80);
    expect(body.batches[0]?.openAt).toBe("2026-06-01T10:00:00.000Z");
    expect(body.batches[0]?.closeAt).toBe("2026-06-02T10:00:00.000Z");
  });

  it("defaults status to all when query param is invalid", async () => {
    await GET(
      new Request("https://example.test/api/admin/batches?status=not-a-status"),
    );

    expect(listAdminBatches).toHaveBeenCalledWith({
      status: "all",
      cursor: undefined,
    });
  });
});
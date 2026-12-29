import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/api/admin-auth", () => ({
  requireAdmin: vi.fn(),
}));

vi.mock("@/lib/admin/override/queries", () => ({
  listAdminQueueEntries: vi.fn(),
}));

import { requireAdmin } from "@/lib/api/admin-auth";
import { listAdminQueueEntries } from "@/lib/admin/override/queries";

import { GET } from "./route";

describe("GET /api/admin/queues pagination contract", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(requireAdmin).mockResolvedValue({ ok: true } as never);
    vi.mocked(listAdminQueueEntries).mockResolvedValue({
      items: [
        {
          id: "qe_1",
          status: "waiting",
          memberName: "Member",
          productName: "Jam",
          producerName: "Farm",
          quantity: 2,
          position: 1,
          targetDate: new Date("2026-07-04T00:00:00.000Z"),
          joinedAt: new Date("2026-06-01T12:00:00.000Z"),
        },
      ],
      nextCursor: "qe_1",
      totalCount: 55,
    });
  });

  it("forwards trimmed cursor and serializes dates", async () => {
    const response = await GET(
      new Request("https://example.test/api/admin/queues?cursor=  qe_prev  "),
    );

    expect(response.status).toBe(200);
    expect(listAdminQueueEntries).toHaveBeenCalledWith({ cursor: "qe_prev" });

    const body = (await response.json()) as {
      entries: { targetDate: string | null; joinedAt: string }[];
      nextCursor: string | null;
      totalCount: number;
    };
    expect(body.totalCount).toBe(55);
    expect(body.nextCursor).toBe("qe_1");
    expect(body.entries[0]?.targetDate).toBe("2026-07-04T00:00:00.000Z");
    expect(body.entries[0]?.joinedAt).toBe("2026-06-01T12:00:00.000Z");
  });

  it("omits cursor when query param is blank", async () => {
    await GET(new Request("https://example.test/api/admin/queues?cursor="));

    expect(listAdminQueueEntries).toHaveBeenCalledWith({ cursor: undefined });
  });
});
import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/db", () => ({
  prisma: {
    dispute: { findMany: vi.fn(), findUnique: vi.fn() },
  },
}));

import { prisma } from "@/lib/db";

import { listAdminDisputes } from "./queries";

const disputeRow = (id: string) => ({
  id,
  status: "open" as const,
  note: "note",
  createdAt: new Date("2026-01-02T12:00:00.000Z"),
  reporter: { displayName: "R" },
  counterparty: { displayName: "C" },
  order: null,
});

describe("listAdminDisputes", () => {
  beforeEach(() => {
    vi.mocked(prisma.dispute.findMany).mockReset();
  });

  it("orders by createdAt and maps list fields", async () => {
    vi.mocked(prisma.dispute.findMany).mockResolvedValue([disputeRow("d1")]);

    const result = await listAdminDisputes({ status: "investigating" });

    expect(prisma.dispute.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { status: "investigating" },
        orderBy: [{ createdAt: "desc" }, { id: "desc" }],
        take: 26,
      }),
    );
    expect(result.items[0]?.reporterName).toBe("R");
    expect(result.nextCursor).toBeNull();
  });

  it("exposes next cursor when an extra row is present", async () => {
    vi.mocked(prisma.dispute.findMany).mockResolvedValue(
      Array.from({ length: 26 }, (_, i) => disputeRow(`d${i}`)),
    );

    const result = await listAdminDisputes({});

    expect(result.items).toHaveLength(25);
    expect(result.nextCursor).toBe("1");
  });
});
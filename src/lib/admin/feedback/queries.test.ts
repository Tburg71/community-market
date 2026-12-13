import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/db", () => ({
  prisma: {
    feedback: { findMany: vi.fn(), findUnique: vi.fn() },
  },
}));

import { prisma } from "@/lib/db";

import { listAdminFeedback } from "./queries";

describe("listAdminFeedback", () => {
  beforeEach(() => {
    vi.mocked(prisma.feedback.findMany).mockReset();
  });

  it("requests one extra row to detect a next page", async () => {
    vi.mocked(prisma.feedback.findMany).mockResolvedValue(
      Array.from({ length: 26 }, (_, i) => ({
        id: `f${i}`,
        title: "t",
        description: null,
        status: "open" as const,
        adminNote: null,
        createdAt: new Date("2026-01-01T00:00:00.000Z"),
        updatedAt: new Date("2026-01-01T00:00:00.000Z"),
        _count: { votes: 0 },
      })),
    );

    const result = await listAdminFeedback({ status: "open" });

    expect(prisma.feedback.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        take: 26,
        where: { status: "open" },
        orderBy: [
          { votes: { _count: "desc" } },
          { createdAt: "desc" },
          { id: "desc" },
        ],
      }),
    );
    expect(result.items).toHaveLength(25);
    expect(result.nextCursor).toBe("1");
  });

  it("fetches cumulative rows when cursor advances", async () => {
    vi.mocked(prisma.feedback.findMany).mockResolvedValue([]);

    await listAdminFeedback({ cursor: "2", limit: 25 });

    expect(prisma.feedback.findMany).toHaveBeenCalledWith(
      expect.objectContaining({ take: 76 }),
    );
  });

  it("returns null next cursor when no further rows", async () => {
    vi.mocked(prisma.feedback.findMany).mockResolvedValue([
      {
        id: "f1",
        title: "Only",
        description: null,
        status: "open" as const,
        adminNote: null,
        createdAt: new Date(),
        updatedAt: new Date(),
        _count: { votes: 2 },
      },
    ]);

    const result = await listAdminFeedback({});

    expect(result.nextCursor).toBeNull();
    expect(result.items[0]?.score).toBe(2);
  });
});
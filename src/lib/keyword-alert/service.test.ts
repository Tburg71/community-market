import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/db", () => ({
  prisma: {
    keywordAlert: {
      count: vi.fn(),
      findFirst: vi.fn(),
      findMany: vi.fn(),
      create: vi.fn(),
      update: vi.fn(),
      delete: vi.fn(),
    },
    smsMessage: {
      findMany: vi.fn(),
    },
  },
}));

import { prisma } from "@/lib/db";

import {
  createMemberKeywordAlert,
  patchMemberKeywordAlert,
} from "./service";

describe("keyword alert service", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(prisma.smsMessage.findMany).mockResolvedValue([]);
  });

  it("rejects empty keyword (UC-SC-69)", async () => {
    const result = await createMemberKeywordAlert("m1", "   ");
    expect(result).toMatchObject({ ok: false, status: 422 });
  });

  it("rejects duplicate keyword (UC-SC-11)", async () => {
    vi.mocked(prisma.keywordAlert.count).mockResolvedValue(1);
    vi.mocked(prisma.keywordAlert.findFirst).mockResolvedValue({
      id: "k1",
    } as never);

    const result = await createMemberKeywordAlert("m1", "Milk");
    expect(result).toMatchObject({ ok: false, status: 409 });
  });

  it("rejects when at max 20 keywords", async () => {
    vi.mocked(prisma.keywordAlert.count).mockResolvedValue(20);
    vi.mocked(prisma.keywordAlert.findFirst).mockResolvedValue(null);

    const result = await createMemberKeywordAlert("m1", "honey");
    expect(result).toMatchObject({ ok: false, status: 422 });
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.error).toContain("20");
    }
  });

  it("stores normalized keyword", async () => {
    vi.mocked(prisma.keywordAlert.count).mockResolvedValue(0);
    vi.mocked(prisma.keywordAlert.findFirst).mockResolvedValue(null);
    vi.mocked(prisma.keywordAlert.create).mockResolvedValue({
      id: "k2",
      keyword: "milk",
      status: "active",
      createdAt: new Date("2026-01-01T00:00:00.000Z"),
      lastNotifiedAt: null,
    } as never);

    const result = await createMemberKeywordAlert("m1", "  MILK ");
    expect(result.ok).toBe(true);
    expect(prisma.keywordAlert.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ keyword: "milk" }),
      }),
    );
  });

  it("pauses an alert for the owner", async () => {
    vi.mocked(prisma.keywordAlert.findFirst).mockResolvedValue({
      id: "k1",
      memberId: "m1",
      keyword: "goat",
      status: "active",
      createdAt: new Date(),
      lastNotifiedAt: null,
    } as never);
    vi.mocked(prisma.keywordAlert.update).mockResolvedValue({
      id: "k1",
      keyword: "goat",
      status: "paused",
      createdAt: new Date(),
      lastNotifiedAt: null,
    } as never);

    const result = await patchMemberKeywordAlert("m1", "k1", "paused");
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.alert.status).toBe("paused");
    }
  });
});
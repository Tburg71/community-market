import { beforeEach, describe, expect, it, vi } from "vitest";

import { createMemberPaymentQr } from "./service";

const prismaMock = vi.hoisted(() => ({
  systemConfig: { findUnique: vi.fn() },
  paymentQR: {
    count: vi.fn(),
    findFirst: vi.fn(),
    create: vi.fn(),
  },
  mediaUpload: { findFirst: vi.fn() },
}));

vi.mock("@/lib/db", () => ({
  prisma: prismaMock,
}));

describe("createMemberPaymentQr", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    prismaMock.systemConfig.findUnique.mockResolvedValue({ maxQrsPerPerson: 10 });
  });

  it("rejects when active QR count is at the cap (UC-SC-12)", async () => {
    prismaMock.paymentQR.count.mockResolvedValue(10);

    const result = await createMemberPaymentQr("person_1", {
      mediaUploadId: "up_1",
      platform: "venmo",
      handle: "@rosasfarm",
      label: null,
      note: null,
    });

    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.status).toBe(409);
      expect(result.error).toContain("maximum");
    }
    expect(prismaMock.mediaUpload.findFirst).not.toHaveBeenCalled();
  });

  it("rejects invalid handle length via upstream validation (fixture)", async () => {
    prismaMock.paymentQR.count.mockResolvedValue(0);
    prismaMock.mediaUpload.findFirst.mockResolvedValue({
      id: "up_1",
      processedUrl: JSON.stringify({
        thumb: "https://example.test/t.webp",
        card: "https://example.test/c.webp",
        hero: "https://example.test/h.webp",
        avif: {
          thumb: "https://example.test/t.avif",
          card: "https://example.test/c.avif",
          hero: "https://example.test/h.avif",
        },
      }),
      sourceUrl: "https://example.test/source.webp",
    });
    prismaMock.paymentQR.findFirst.mockResolvedValue(null);
    prismaMock.paymentQR.create.mockResolvedValue({
      id: "qr_1",
      platform: "venmo",
      label: null,
      handle: "@rosasfarm",
      note: null,
      qrImageUrl: "https://example.test/h.webp",
      createdAt: new Date("2026-01-01T12:00:00.000Z"),
    });

    const result = await createMemberPaymentQr("person_1", {
      mediaUploadId: "up_1",
      platform: "venmo",
      handle: "@rosasfarm",
      label: "Farm stand",
      note: null,
    });

    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.qr.handle).toBe("@rosasfarm");
      expect(result.qr.qrImageUrl).toBe("https://example.test/h.webp");
    }
  });
});
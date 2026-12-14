import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/db", () => ({
  prisma: {
    product: { findUnique: vi.fn() },
    batch: { count: vi.fn(), groupBy: vi.fn() },
  },
}));

import { prisma } from "@/lib/db";

import { loadAdminProductDetail } from "./admin-product-detail";

describe("loadAdminProductDetail", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("returns null when product is missing", async () => {
    vi.mocked(prisma.product.findUnique).mockResolvedValue(null);
    const result = await loadAdminProductDetail("missing");
    expect(result).toBeNull();
  });
});
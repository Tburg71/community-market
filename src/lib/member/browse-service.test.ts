import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  findUnique: vi.fn(),
  productFindMany: vi.fn(),
  orderGroupBy: vi.fn(),
  personFindMany: vi.fn(),
}));

vi.mock("@/lib/db", () => ({
  prisma: {
    person: {
      findUnique: mocks.findUnique,
      findMany: mocks.personFindMany,
    },
    product: { findMany: mocks.productFindMany },
    orderItem: { groupBy: mocks.orderGroupBy },
    producerProfile: { findMany: vi.fn().mockResolvedValue([]) },
  },
}));

import { loadMemberBrowseCatalog } from "@/lib/member/browse-service";

describe("loadMemberBrowseCatalog", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.findUnique.mockResolvedValue({
      postalCode: "62704",
      browseGroupingFilter: "all",
      browseSortOption: "newest",
    });
    mocks.productFindMany.mockResolvedValue([]);
    mocks.orderGroupBy.mockResolvedValue([]);
    mocks.personFindMany.mockResolvedValue([]);
  });

  it("loads only active products for member browse", async () => {
    await loadMemberBrowseCatalog("member_1");

    expect(mocks.productFindMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { status: "active" },
      }),
    );
  });
});
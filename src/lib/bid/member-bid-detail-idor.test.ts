import { beforeEach, describe, expect, it, vi } from "vitest";

const bidFindFirst = vi.fn();

vi.mock("@/lib/db", () => ({
  prisma: {
    bid: { findFirst: (...args: unknown[]) => bidFindFirst(...args) },
    systemConfig: { findUnique: vi.fn() },
    person: { findUnique: vi.fn() },
  },
}));

import { loadMemberBidDetail } from "./service";

describe("loadMemberBidDetail ownership (UC-SC-94)", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    bidFindFirst.mockResolvedValue(null);
  });

  it("returns null when the bid belongs to another member (scoped lookup)", async () => {
    const detail = await loadMemberBidDetail("member_a", "bid_other");

    expect(detail).toBeNull();
    expect(bidFindFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: "bid_other", memberId: "member_a" },
      }),
    );
  });
});
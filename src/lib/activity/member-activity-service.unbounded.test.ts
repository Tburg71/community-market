import { beforeEach, describe, expect, it, vi } from "vitest";

const orderFindMany = vi.fn().mockResolvedValue([]);
const bidFindMany = vi.fn().mockResolvedValue([]);
const queueFindMany = vi.fn().mockResolvedValue([]);
const bidGroupBy = vi.fn().mockResolvedValue([]);

vi.mock("@/lib/db", () => ({
  prisma: {
    order: { findMany: (...args: unknown[]) => orderFindMany(...args) },
    bid: {
      findMany: (...args: unknown[]) => bidFindMany(...args),
      groupBy: (...args: unknown[]) => bidGroupBy(...args),
    },
    queueEntry: { findMany: (...args: unknown[]) => queueFindMany(...args) },
  },
}));

import { loadMemberActivity } from "./member-activity-service";

/** Documents CMC-118 baseline: service loads all rows for the member (no `take` / cursor). */
describe("loadMemberActivity unbounded fetch", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("queries orders, bids, and queue entries without pagination caps", async () => {
    await loadMemberActivity("member_abc");

    for (const call of [orderFindMany, bidFindMany, queueFindMany]) {
      expect(call).toHaveBeenCalledTimes(1);
      const arg = call.mock.calls[0]?.[0] as Record<string, unknown>;
      expect(arg).toBeDefined();
      expect(arg).not.toHaveProperty("take");
      expect(arg).not.toHaveProperty("skip");
    }

    expect(orderFindMany.mock.calls[0]?.[0]).toMatchObject({
      where: { memberId: "member_abc" },
    });
    expect(bidFindMany.mock.calls[0]?.[0]).toMatchObject({
      where: { memberId: "member_abc" },
    });
    expect(queueFindMany.mock.calls[0]?.[0]).toMatchObject({
      where: { memberId: "member_abc" },
    });
  });
});
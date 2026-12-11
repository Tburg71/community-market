import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/db", () => ({
  prisma: {
    queueEntry: {
      findMany: vi.fn(),
    },
  },
}));

import { prisma } from "@/lib/db";

import { countQueueCancelFlags } from "./queue-cancel-flags";

const findMany = vi.mocked(prisma.queueEntry.findMany);

describe("countQueueCancelFlags", () => {
  beforeEach(() => {
    findMany.mockReset();
  });

  it("counts member-product pairs with enough cancelled entries", async () => {
    findMany.mockResolvedValue([
      { memberId: "m1", productId: "prod1" },
      { memberId: "m1", productId: "prod1" },
      { memberId: "m1", productId: "prod1" },
      { memberId: "m2", productId: "prod1" },
    ] as never);

    await expect(countQueueCancelFlags(3, 30)).resolves.toBe(1);
  });
});
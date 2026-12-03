import { beforeEach, describe, expect, it, vi } from "vitest";

import { BATCH_MODE_IMMUTABLE_MESSAGE } from "./types";
import { BatchServiceError, patchProducerBatch } from "./service";

vi.mock("@/lib/db", () => ({
  prisma: {
    batch: {
      findFirst: vi.fn(),
      update: vi.fn(),
    },
  },
}));

import { prisma } from "@/lib/db";

describe("patchProducerBatch", () => {
  beforeEach(() => {
    vi.mocked(prisma.batch.findFirst).mockReset();
    vi.mocked(prisma.batch.update).mockReset();
  });

  it("rejects mode change after batch opens (UC-SC-19)", async () => {
    vi.mocked(prisma.batch.findFirst).mockResolvedValue({
      id: "b1",
      mode: "batch",
      status: "open",
      productId: "p1",
      product: { id: "p1", producerId: "prod1" },
    } as never);

    await expect(
      patchProducerBatch("prod1", "b1", { mode: "made_to_order" }),
    ).rejects.toMatchObject({
      message: BATCH_MODE_IMMUTABLE_MESSAGE,
      status: 422,
    } satisfies Partial<BatchServiceError>);

    expect(prisma.batch.update).not.toHaveBeenCalled();
  });
});
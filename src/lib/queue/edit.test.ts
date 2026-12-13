import { beforeEach, describe, expect, it, vi } from "vitest";

const resolveTargetBatchId = vi.fn();

vi.mock("@/lib/db", () => ({
  prisma: {
    queueEntry: {
      findFirst: vi.fn(),
      update: vi.fn(),
    },
  },
}));

vi.mock("./join", () => ({
  resolveTargetBatchId: (...args: unknown[]) => resolveTargetBatchId(...args),
}));

import { prisma } from "@/lib/db";

import { updateQueueEntry } from "./edit";
import { QUEUE_EDIT_INVALID_MESSAGE } from "./types";

describe("updateQueueEntry (UC-SC-111)", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    resolveTargetBatchId.mockResolvedValue(null);
  });

  it("rejects edit when entry was promoted (fulfilled)", async () => {
    vi.mocked(prisma.queueEntry.findFirst).mockResolvedValue({
      id: "qe_1",
      memberId: "mem_1",
      productId: "prod_1",
      status: "fulfilled",
      quantity: 1,
      targetDate: null,
    } as never);

    await expect(
      updateQueueEntry("mem_1", "qe_1", { quantity: 2 }),
    ).rejects.toMatchObject({
      status: 422,
      message: QUEUE_EDIT_INVALID_MESSAGE,
    });

    expect(prisma.queueEntry.update).not.toHaveBeenCalled();
  });

  it("rejects edit when status is notified", async () => {
    vi.mocked(prisma.queueEntry.findFirst).mockResolvedValue({
      id: "qe_2",
      memberId: "mem_1",
      productId: "prod_1",
      status: "notified",
      quantity: 1,
      targetDate: null,
    } as never);

    await expect(
      updateQueueEntry("mem_1", "qe_2", { targetDate: "2026-12-01" }),
    ).rejects.toMatchObject({
      status: 422,
      message: QUEUE_EDIT_INVALID_MESSAGE,
    });

    expect(prisma.queueEntry.update).not.toHaveBeenCalled();
  });

  it("allows edit while waiting", async () => {
    const joinedAt = new Date("2026-06-01T12:00:00.000Z");
    vi.mocked(prisma.queueEntry.findFirst).mockResolvedValue({
      id: "qe_3",
      memberId: "mem_1",
      productId: "prod_1",
      status: "waiting",
      quantity: 1,
      targetDate: null,
      position: 2,
      batchId: null,
      joinedAt,
    } as never);
    vi.mocked(prisma.queueEntry.update).mockResolvedValue({
      id: "qe_3",
      memberId: "mem_1",
      productId: "prod_1",
      status: "waiting",
      quantity: 3,
      targetDate: null,
      position: 2,
      batchId: null,
      joinedAt,
    } as never);

    const entry = await updateQueueEntry("mem_1", "qe_3", { quantity: 3 });

    expect(entry.quantity).toBe(3);
    expect(prisma.queueEntry.update).toHaveBeenCalledWith({
      where: { id: "qe_3" },
      data: { quantity: 3 },
    });
  });
});
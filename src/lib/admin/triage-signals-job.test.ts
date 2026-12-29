import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/db", () => ({
  prisma: {
    systemConfig: { findUnique: vi.fn() },
    triageSignalFlag: {
      findUnique: vi.fn(),
      create: vi.fn(),
      update: vi.fn(),
    },
  },
}));

vi.mock("./bid-collusion-flags", () => ({
  findBidCollusionCandidates: vi.fn(),
}));
vi.mock("./queue-cancel-flags", () => ({
  findQueueCancelCandidates: vi.fn(),
}));

import { prisma } from "@/lib/db";

import { findBidCollusionCandidates } from "./bid-collusion-flags";
import { findQueueCancelCandidates } from "./queue-cancel-flags";
import { runTriageSignalsJob } from "./triage-signals-job";

const findUnique = vi.mocked(prisma.triageSignalFlag.findUnique);
const create = vi.mocked(prisma.triageSignalFlag.create);
const update = vi.mocked(prisma.triageSignalFlag.update);

describe("runTriageSignalsJob", () => {
  beforeEach(() => {
    vi.mocked(prisma.systemConfig.findUnique).mockResolvedValue({
      bidCollusionThresholdWins: 3,
      bidCollusionThresholdCancellations: 2,
      queueCancelFlagThreshold: 3,
      queueCancelFlagWindowDays: 30,
    } as never);
    findUnique.mockReset();
    create.mockReset();
    update.mockReset();
    findUnique.mockResolvedValue(null);
    create.mockResolvedValue({ id: "f1" } as never);
    update.mockResolvedValue({} as never);
    vi.mocked(findBidCollusionCandidates).mockReset();
    vi.mocked(findQueueCancelCandidates).mockReset();
    vi.mocked(findBidCollusionCandidates).mockResolvedValue([]);
    vi.mocked(findQueueCancelCandidates).mockResolvedValue([]);
  });

  it("creates bid collusion flag when bidder wins 3 bids with 2 bad orders", async () => {
    vi.mocked(findBidCollusionCandidates).mockResolvedValue([
      {
        dedupeKey: "bid_collusion:m1:p1",
        memberId: "m1",
        producerId: "p1",
        winCount: 3,
        badOrderCount: 2,
      },
    ]);

    const result = await runTriageSignalsJob(new Date("2026-06-10T12:00:00.000Z"));

    expect(result.bidCollusionCreated).toBe(1);
    expect(create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          kind: "bid_collusion",
          memberId: "m1",
          producerId: "p1",
          winCount: 3,
          badOrderCount: 2,
        }),
      }),
    );
  });

  it("creates queue cancel flag when member cancels queue 3 times", async () => {
    vi.mocked(findQueueCancelCandidates).mockResolvedValue([
      {
        dedupeKey: "queue_cancel:m1:prod1",
        memberId: "m1",
        productId: "prod1",
        queueCancelCount: 3,
      },
    ]);

    const result = await runTriageSignalsJob();

    expect(result.queueCancelCreated).toBe(1);
    expect(create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          kind: "queue_cancel",
          memberId: "m1",
          productId: "prod1",
          queueCancelCount: 3,
        }),
      }),
    );
  });

  it("skips recreating dismissed flags", async () => {
    vi.mocked(findBidCollusionCandidates).mockResolvedValue([
      {
        dedupeKey: "bid_collusion:m1:p1",
        memberId: "m1",
        producerId: "p1",
        winCount: 4,
        badOrderCount: 3,
      },
    ]);
    findUnique.mockResolvedValue({ id: "existing", status: "dismissed" });

    const result = await runTriageSignalsJob();

    expect(result.bidCollusionSkippedDismissed).toBe(1);
    expect(create).not.toHaveBeenCalled();
    expect(update).not.toHaveBeenCalled();
  });
});
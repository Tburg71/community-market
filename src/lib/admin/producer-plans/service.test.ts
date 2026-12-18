import { beforeEach, describe, expect, it, vi } from "vitest";

const dispatchPlanUpdated = vi.fn();

vi.mock("@/lib/sms/plan-notifications", () => ({
  dispatchPlanUpdatedNotification: (...args: unknown[]) =>
    dispatchPlanUpdated(...args),
}));

vi.mock("@/lib/producer/lifo-cap-pause", () => ({
  maybeRunLifoAfterElevationEnds: vi.fn(),
}));

vi.mock("@/lib/producer/capacity-limits", () => ({
  computeHasElevatedProducerLimits: vi.fn().mockReturnValue(false),
  loadProducerPlanSnapshot: vi.fn().mockResolvedValue({
    tier: "free",
    paidThrough: null,
    sponsorThrough: null,
  }),
}));

vi.mock("@/lib/db", () => ({
  prisma: {
    person: { findUnique: vi.fn() },
    producerPlan: { findUnique: vi.fn(), upsert: vi.fn() },
    $transaction: vi.fn(),
    adminAction: { create: vi.fn() },
  },
}));

import { prisma } from "@/lib/db";

import {
  adminSetProducerPaidThrough,
  adminSetProducerTierFree,
} from "./service";

describe("producer plan admin service", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(prisma.person.findUnique).mockResolvedValue({
      id: "prod_1",
      email: "producer@example.com",
      roles: [{ role: "producer" }],
    } as never);
    vi.mocked(prisma.$transaction).mockImplementation(async (fn) =>
      fn(prisma as never),
    );
    vi.mocked(prisma.producerPlan.upsert).mockResolvedValue({} as never);
    vi.mocked(prisma.adminAction.create).mockResolvedValue({} as never);
  });

  it("rejects short reasons", async () => {
    const result = await adminSetProducerPaidThrough({
      adminId: "admin_1",
      producerId: "prod_1",
      paidThrough: new Date("2026-12-01"),
      reason: "no",
    });
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.status).toBe(422);
  });

  it("sets paid-through and notifies producer", async () => {
    const paidThrough = new Date("2026-12-01T00:00:00.000Z");
    const result = await adminSetProducerPaidThrough({
      adminId: "admin_1",
      producerId: "prod_1",
      paidThrough,
      reason: "Renewed offline",
    });
    expect(result.ok).toBe(true);
    expect(prisma.producerPlan.upsert).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { producerId: "prod_1" },
        update: expect.objectContaining({ tier: "paid", paidThrough }),
      }),
    );
    expect(dispatchPlanUpdated).toHaveBeenCalled();
  });

  it("downgrades to free tier", async () => {
    vi.mocked(prisma.producerPlan.findUnique).mockResolvedValue({
      paidThrough: new Date("2026-01-01"),
    } as never);

    const result = await adminSetProducerTierFree({
      adminId: "admin_1",
      producerId: "prod_1",
      reason: "Requested downgrade",
    });
    expect(result.ok).toBe(true);
    expect(prisma.producerPlan.upsert).toHaveBeenCalledWith(
      expect.objectContaining({
        update: expect.objectContaining({ tier: "free" }),
      }),
    );
  });
});
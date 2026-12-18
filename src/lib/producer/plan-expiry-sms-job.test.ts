import { beforeEach, describe, expect, it, vi } from "vitest";

const dispatchPlanExpired = vi.fn();
const dispatchPlanExpiringSoon = vi.fn();

vi.mock("@/lib/sms/plan-notifications", () => ({
  dispatchPlanExpiredNotification: (...args: unknown[]) =>
    dispatchPlanExpired(...args),
  dispatchPlanExpiringSoonNotification: (...args: unknown[]) =>
    dispatchPlanExpiringSoon(...args),
}));

vi.mock("./lifo-cap-pause", () => ({
  runProducerCapLifoPause: vi.fn().mockResolvedValue({ pausedCount: 0 }),
}));

vi.mock("@/lib/db", () => ({
  prisma: {
    producerPlan: { findMany: vi.fn() },
    smsMessage: { findFirst: vi.fn() },
  },
}));

import { prisma } from "@/lib/db";

import { runPlanExpirySmsJob } from "./plan-expiry-sms-job";

describe("runPlanExpirySmsJob", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(prisma.smsMessage.findFirst).mockResolvedValue(null);
  });

  it("sends plan expired when paid_through is in the past", async () => {
    vi.mocked(prisma.producerPlan.findMany).mockResolvedValue([
      {
        producerId: "prod_1",
        tier: "paid",
        paidThrough: new Date("2026-01-01T00:00:00.000Z"),
        sponsorThrough: null,
      },
    ] as never);

    const result = await runPlanExpirySmsJob(
      new Date("2026-06-01T00:00:00.000Z"),
    );

    expect(result.expiredSent).toBe(1);
    expect(dispatchPlanExpired).toHaveBeenCalledWith({ producerId: "prod_1" });
  });

  it("sends expiring soon within T-14 window", async () => {
    vi.mocked(prisma.producerPlan.findMany).mockResolvedValue([
      {
        producerId: "prod_2",
        tier: "paid",
        paidThrough: new Date("2026-06-10T00:00:00.000Z"),
        sponsorThrough: null,
      },
    ] as never);

    const result = await runPlanExpirySmsJob(
      new Date("2026-06-01T00:00:00.000Z"),
    );

    expect(result.expiringSoonSent).toBe(1);
    expect(dispatchPlanExpiringSoon).toHaveBeenCalled();
  });
});
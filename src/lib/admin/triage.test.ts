import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/db", () => ({
  prisma: {
    systemConfig: { findUnique: vi.fn() },
    producerApplication: { count: vi.fn() },
    dispute: { count: vi.fn(), findFirst: vi.fn() },
    producerPlan: { count: vi.fn() },
  },
}));

vi.mock("./bid-collusion-flags", () => ({
  countBidCollusionFlagPairs: vi.fn(),
}));
vi.mock("./queue-cancel-flags", () => ({
  countQueueCancelFlags: vi.fn(),
}));
vi.mock("./sms-delivery-alert", () => ({
  getSmsDeliveryAlertSummary: vi.fn(),
}));

import { prisma } from "@/lib/db";

import { countBidCollusionFlagPairs } from "./bid-collusion-flags";
import { countQueueCancelFlags } from "./queue-cancel-flags";
import { getSmsDeliveryAlertSummary } from "./sms-delivery-alert";
import { loadTriageSnapshot } from "./triage";

const now = new Date("2026-06-10T12:00:00.000Z");

describe("loadTriageSnapshot", () => {
  beforeEach(() => {
    vi.mocked(prisma.systemConfig.findUnique).mockResolvedValue({
      bidCollusionThresholdWins: 3,
      bidCollusionThresholdCancellations: 2,
      queueCancelFlagThreshold: 3,
      queueCancelFlagWindowDays: 30,
    } as never);
    vi.mocked(prisma.producerApplication.count).mockResolvedValue(0);
    vi.mocked(prisma.dispute.count).mockResolvedValue(0);
    vi.mocked(prisma.dispute.findFirst).mockResolvedValue(null);
    vi.mocked(prisma.producerPlan.count).mockResolvedValue(0);
    vi.mocked(countBidCollusionFlagPairs).mockResolvedValue(0);
    vi.mocked(countQueueCancelFlags).mockResolvedValue(0);
    vi.mocked(getSmsDeliveryAlertSummary).mockResolvedValue({
      active: false,
      failureRate: 0,
      failureCount: 0,
      totalTracked: 0,
    });
  });

  it("includes producer request card when pending applications exist", async () => {
    vi.mocked(prisma.producerApplication.count).mockResolvedValue(2);

    const snapshot = await loadTriageSnapshot(now);

    expect(snapshot.openItems).toHaveLength(1);
    expect(snapshot.openItems[0]?.id).toBe("producer-requests");
    expect(snapshot.openItems[0]?.href).toBe(
      "/admin/users?producerApplications=pending",
    );
    expect(snapshot.openItems[0]?.title).toContain("2 producer requests");
  });

  it("omits empty open-item and signal sections", async () => {
    const snapshot = await loadTriageSnapshot(now);
    expect(snapshot.openItems).toHaveLength(0);
    expect(snapshot.signals).toHaveLength(0);
  });

  it("never includes a product review queue card", async () => {
    vi.mocked(prisma.producerApplication.count).mockResolvedValue(1);
    vi.mocked(countBidCollusionFlagPairs).mockResolvedValue(1);

    const snapshot = await loadTriageSnapshot(now);
    const ids = [...snapshot.openItems, ...snapshot.signals].map((c) => c.id);
    expect(ids.some((id) => id.includes("review"))).toBe(false);
  });
});
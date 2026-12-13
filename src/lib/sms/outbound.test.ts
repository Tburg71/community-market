import { beforeEach, describe, expect, it, vi } from "vitest";

const deliverOutboundSms = vi.fn();
const queueMarketingDigestItem = vi.fn();
const flushMarketingDigest = vi.fn();
const loadMarketingSendCounts = vi.fn();

vi.mock("@/lib/sms/deliver", () => ({
  deliverOutboundSms: (...args: unknown[]) => deliverOutboundSms(...args),
}));

vi.mock("@/lib/sms/digest", () => ({
  queueMarketingDigestItem: (...args: unknown[]) =>
    queueMarketingDigestItem(...args),
  flushMarketingDigest: (...args: unknown[]) => flushMarketingDigest(...args),
}));

vi.mock("@/lib/sms/marketing-counts", () => ({
  loadMarketingSendCounts: (...args: unknown[]) => loadMarketingSendCounts(...args),
}));

vi.mock("@/lib/db", () => ({
  prisma: {
    person: { findUnique: vi.fn() },
    systemConfig: { findUnique: vi.fn() },
  },
}));

import { prisma } from "@/lib/db";

import { sendMarketingSms } from "./outbound";

describe("sendMarketingSms", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(prisma.person.findUnique).mockResolvedValue({
      smsOptIn: true,
      timezone: "America/Chicago",
      smsQuietHoursStart: null,
      smsQuietHoursEnd: null,
    } as never);
    vi.mocked(prisma.systemConfig.findUnique).mockResolvedValue({
      marketingSmsLimitPerDay: 10,
      keywordRateLimitPerDay: 5,
    } as never);
    queueMarketingDigestItem.mockResolvedValue(undefined);
    flushMarketingDigest.mockResolvedValue(undefined);
    deliverOutboundSms.mockResolvedValue({ outcome: "sent" });
  });

  it("queues digest when daily marketing cap reached (UC-SC-102)", async () => {
    loadMarketingSendCounts.mockResolvedValue({
      marketingSentToday: 10,
      keywordAlertsSentToday: 0,
    });

    const outcome = await sendMarketingSms({
      personId: "person_1",
      to: "+15551234567",
      body: "New batch",
      marketingKind: "product_subscription",
      digestSummary: "New batch: Honey",
      now: new Date("2026-06-01T15:00:00.000Z"),
    });

    expect(outcome).toBe("digest");
    expect(queueMarketingDigestItem).toHaveBeenCalled();
    expect(flushMarketingDigest).toHaveBeenCalled();
    expect(deliverOutboundSms).not.toHaveBeenCalled();
  });

  it("queues digest at keyword alert sub-limit (UC-SC-103)", async () => {
    loadMarketingSendCounts.mockResolvedValue({
      marketingSentToday: 4,
      keywordAlertsSentToday: 5,
    });

    const outcome = await sendMarketingSms({
      personId: "person_1",
      to: "+15551234567",
      body: "Keyword match",
      marketingKind: "keyword_alert",
      digestSummary: "Livestock: goats",
      now: new Date("2026-06-01T15:00:00.000Z"),
    });

    expect(outcome).toBe("digest");
    expect(deliverOutboundSms).not.toHaveBeenCalled();
  });

  it("sends immediately below marketing cap", async () => {
    loadMarketingSendCounts.mockResolvedValue({
      marketingSentToday: 3,
      keywordAlertsSentToday: 1,
    });

    const outcome = await sendMarketingSms({
      personId: "person_1",
      to: "+15551234567",
      body: "Notify me",
      marketingKind: "batch_opening",
      digestSummary: "Batch open",
      now: new Date("2026-06-01T15:00:00.000Z"),
    });

    expect(outcome).toBe("sent");
    expect(deliverOutboundSms).toHaveBeenCalledWith(
      expect.objectContaining({
        category: "marketing",
        marketingKind: "batch_opening",
      }),
    );
  });
});
import { beforeEach, describe, expect, it, vi } from "vitest";

const deliverOutboundSms = vi.fn();
const queueMarketingDigestItem = vi.fn();
const flushMarketingDigest = vi.fn();

vi.mock("@/lib/sms/deliver", () => ({
  deliverOutboundSms: (...args: unknown[]) => deliverOutboundSms(...args),
}));

vi.mock("@/lib/sms/digest", () => ({
  queueMarketingDigestItem: (...args: unknown[]) => queueMarketingDigestItem(...args),
  flushMarketingDigest: (...args: unknown[]) => flushMarketingDigest(...args),
}));

vi.mock("@/lib/db", () => ({
  prisma: {
    person: { findUnique: vi.fn() },
    systemConfig: { findUnique: vi.fn() },
    smsMessage: { groupBy: vi.fn() },
  },
}));

import { prisma } from "@/lib/db";
import { dispatchKeywordBatchOpenAlerts } from "@/lib/keyword-alert/sms-dispatch";
import { sendMarketingSms } from "@/lib/sms/outbound";

vi.mock("@/lib/sms/app-base-url", () => ({
  resolveAppBaseUrl: () => "https://example.test",
}));

vi.mock("@/lib/sms/person-phone", () => ({
  loadMarketingSmsTarget: vi.fn(async (personId: string) => ({
    personId,
    phone: "+15551234567",
  })),
}));

const personFindUnique = vi.mocked(prisma.person.findUnique);
const systemConfigFindUnique = vi.mocked(prisma.systemConfig.findUnique);
const groupBy = vi.mocked(prisma.smsMessage.groupBy);

const memberPerson = {
  smsOptIn: true,
  timezone: "America/Chicago",
  smsQuietHoursStart: 21,
  smsQuietHoursEnd: 8,
};

const defaultLimits = {
  marketingSmsLimitPerDay: 10,
  keywordRateLimitPerDay: 5,
};

function mockMarketingCounts(input: {
  marketingSentToday: number;
  keywordAlertsSentToday: number;
}): void {
  const rows: Array<{ marketingKind: string; _count: { _all: number } }> = [];
  const otherMarketing =
    input.marketingSentToday - input.keywordAlertsSentToday;
  if (input.keywordAlertsSentToday > 0) {
    rows.push({
      marketingKind: "keyword_alert",
      _count: { _all: input.keywordAlertsSentToday },
    });
  }
  if (otherMarketing > 0) {
    rows.push({
      marketingKind: "product_subscription",
      _count: { _all: otherMarketing },
    });
  }
  groupBy.mockResolvedValue(rows as never);
}

describe("sendMarketingSms (UC-SC-102, UC-SC-103)", () => {
  const now = new Date("2026-12-10T16:00:00.000Z");

  beforeEach(() => {
    vi.clearAllMocks();
    personFindUnique.mockResolvedValue(memberPerson as never);
    systemConfigFindUnique.mockResolvedValue(defaultLimits as never);
    queueMarketingDigestItem.mockResolvedValue(undefined);
    flushMarketingDigest.mockResolvedValue(undefined);
    deliverOutboundSms.mockResolvedValue({ outcome: "sent", messageId: "sms_1" });
  });

  it("UC-SC-103: queues digest when marketing cap reached via marketing-counts", async () => {
    mockMarketingCounts({
      marketingSentToday: 10,
      keywordAlertsSentToday: 2,
    });

    const outcome = await sendMarketingSms({
      personId: "member_1",
      to: "+15551234567",
      body: "Batch open milk",
      marketingKind: "product_subscription",
      digestSummary: "Subscription: milk",
      now,
    });

    expect(outcome).toBe("digest");
    expect(queueMarketingDigestItem).toHaveBeenCalledWith({
      personId: "member_1",
      summary: "Subscription: milk",
      deepLink: undefined,
    });
    expect(flushMarketingDigest).toHaveBeenCalled();
    expect(deliverOutboundSms).not.toHaveBeenCalled();
  });

  it("UC-SC-102: queues digest when keyword sub-limit reached via marketing-counts", async () => {
    mockMarketingCounts({
      marketingSentToday: 5,
      keywordAlertsSentToday: 5,
    });

    const outcome = await sendMarketingSms({
      personId: "member_1",
      to: "+15551234567",
      body: "Keyword batch alert",
      marketingKind: "keyword_alert",
      digestSummary: "Batch: milk",
      now,
    });

    expect(outcome).toBe("digest");
    expect(queueMarketingDigestItem).toHaveBeenCalled();
    expect(deliverOutboundSms).not.toHaveBeenCalled();
  });

  it("sends individual SMS when under both caps", async () => {
    mockMarketingCounts({
      marketingSentToday: 4,
      keywordAlertsSentToday: 4,
    });

    const outcome = await sendMarketingSms({
      personId: "member_1",
      to: "+15551234567",
      body: "Keyword batch alert",
      marketingKind: "keyword_alert",
      digestSummary: "Batch: milk",
      templateKey: "keyword_new_batch",
      now,
    });

    expect(outcome).toBe("sent");
    expect(queueMarketingDigestItem).not.toHaveBeenCalled();
    expect(deliverOutboundSms).toHaveBeenCalledWith(
      expect.objectContaining({
        category: "marketing",
        marketingKind: "keyword_alert",
        body: "Keyword batch alert",
      }),
    );
  });

  it("UC-SC-102/103: batch-open keyword dispatch uses digest path at keyword sub-limit", async () => {
    mockMarketingCounts({
      marketingSentToday: 5,
      keywordAlertsSentToday: 5,
    });

    const dispatched = await dispatchKeywordBatchOpenAlerts({
      productId: "prod_1",
      productName: "Raw milk",
      grouping: "food",
      producerDisplayName: "Green Farm",
      effectivePickupWindow: null,
      recipients: [{ memberId: "member_1", alertId: "alert_1" }],
    });

    expect(dispatched).toBe(1);
    expect(queueMarketingDigestItem).toHaveBeenCalledWith(
      expect.objectContaining({
        personId: "member_1",
        summary: "Batch: Raw milk",
      }),
    );
    expect(deliverOutboundSms).not.toHaveBeenCalled();
  });
});
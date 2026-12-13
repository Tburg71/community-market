import { beforeEach, describe, expect, it, vi } from "vitest";

const deliverOutboundSms = vi.fn();
const queueMarketingDigestItem = vi.fn();
const flushMarketingDigest = vi.fn();
const sendViaTwilio = vi.fn();

vi.mock("@/lib/sms/deliver", async () => {
  const actual = await vi.importActual<typeof import("@/lib/sms/deliver")>(
    "@/lib/sms/deliver",
  );
  return {
    ...actual,
    deliverOutboundSms: (...args: unknown[]) => deliverOutboundSms(...args),
  };
});

vi.mock("@/lib/sms/digest", () => ({
  queueMarketingDigestItem: (...args: unknown[]) => queueMarketingDigestItem(...args),
  flushMarketingDigest: (...args: unknown[]) => flushMarketingDigest(...args),
}));

vi.mock("@/lib/sms/twilio-transport", () => ({
  sendViaTwilio: (...args: unknown[]) => sendViaTwilio(...args),
}));

vi.mock("@/lib/db", () => ({
  prisma: {
    batch: { findUnique: vi.fn() },
    keywordAlert: { findMany: vi.fn(), updateMany: vi.fn() },
    productSubscription: { findMany: vi.fn(), updateMany: vi.fn() },
    person: { findUnique: vi.fn() },
    systemConfig: { findUnique: vi.fn() },
    smsMessage: {
      groupBy: vi.fn(),
      create: vi.fn(),
      update: vi.fn(),
    },
    smsMarketingDigestItem: {
      create: vi.fn(),
      findMany: vi.fn(),
      updateMany: vi.fn(),
    },
  },
}));

vi.mock("@/lib/sms/app-base-url", () => ({
  resolveAppBaseUrl: () => "https://example.test",
}));

import { prisma } from "@/lib/db";
import { keywordMatchesText } from "@/lib/keyword-alert/match";

import { dispatchBatchOpenNotifications } from "./open-notifications";

const batchFindUnique = vi.mocked(prisma.batch.findUnique);
const keywordFindMany = vi.mocked(prisma.keywordAlert.findMany);
const keywordUpdateMany = vi.mocked(prisma.keywordAlert.updateMany);
const subscriptionFindMany = vi.mocked(prisma.productSubscription.findMany);
const subscriptionUpdateMany = vi.mocked(prisma.productSubscription.updateMany);
const personFindUnique = vi.mocked(prisma.person.findUnique);
const systemConfigFindUnique = vi.mocked(prisma.systemConfig.findUnique);
const groupBy = vi.mocked(prisma.smsMessage.groupBy);
const smsCreate = vi.mocked(prisma.smsMessage.create);
const smsUpdate = vi.mocked(prisma.smsMessage.update);

const defaultBatch = {
  effectivePickupWindow: null,
  product: {
    id: "prod_milk",
    name: "Farm fresh raw milk",
    grouping: "food" as const,
    producer: { displayName: "Green Farm" },
  },
};

const memberPhone = {
  phoneE164: "+15559876543",
  smsOptIn: true,
  timezone: "America/Chicago",
  smsQuietHoursStart: 21,
  smsQuietHoursEnd: 8,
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

describe("keyword match for batch open alerts", () => {
  it("matches case-insensitively within product name", () => {
    expect(keywordMatchesText("MILK", "Farm fresh raw milk")).toBe(true);
    expect(keywordMatchesText("goat", "Pasture goat share")).toBe(true);
    expect(keywordMatchesText("honey", "Raw milk")).toBe(false);
  });
});

describe("dispatchBatchOpenNotifications (UC-S-08, UC-S-09)", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    batchFindUnique.mockResolvedValue(defaultBatch as never);
    keywordUpdateMany.mockResolvedValue({ count: 1 } as never);
    subscriptionUpdateMany.mockResolvedValue({ count: 1 } as never);
    systemConfigFindUnique.mockResolvedValue({
      marketingSmsLimitPerDay: 10,
      keywordRateLimitPerDay: 5,
    } as never);
    mockMarketingCounts({ marketingSentToday: 0, keywordAlertsSentToday: 0 });
    queueMarketingDigestItem.mockResolvedValue(undefined);
    flushMarketingDigest.mockResolvedValue(undefined);
    deliverOutboundSms.mockResolvedValue({ outcome: "sent", messageId: "sms_1" });
    sendViaTwilio.mockResolvedValue({ ok: true, providerSid: "SM_test" });
    smsCreate.mockImplementation(async ({ data }) => ({
      id: "sms_row_1",
      ...data,
    }));
    smsUpdate.mockResolvedValue({} as never);

    personFindUnique.mockImplementation(async (args) => {
      const select = args?.select as Record<string, boolean> | undefined;
      if (select?.phoneE164 !== undefined && select?.smsOptIn !== undefined) {
        return {
          phoneE164: memberPhone.phoneE164,
          smsOptIn: memberPhone.smsOptIn,
        } as never;
      }
      return {
        smsOptIn: memberPhone.smsOptIn,
        timezone: memberPhone.timezone,
        smsQuietHoursStart: memberPhone.smsQuietHoursStart,
        smsQuietHoursEnd: memberPhone.smsQuietHoursEnd,
      } as never;
    });
  });

  it("dispatches keyword and subscription alerts for matching members", async () => {
    keywordFindMany.mockResolvedValue([
      { id: "kw_milk", keyword: "milk", memberId: "member_kw" },
      { id: "kw_honey", keyword: "honey", memberId: "member_skip" },
    ] as never);
    subscriptionFindMany.mockResolvedValue([
      { id: "sub_1", memberId: "member_sub" },
    ] as never);

    const result = await dispatchBatchOpenNotifications(
      "batch_1",
      "prod_milk",
      "Farm fresh raw milk",
    );

    expect(result).toEqual({
      keywordAlertsDispatched: 1,
      productSubscriptionsDispatched: 1,
    });
    expect(keywordUpdateMany).toHaveBeenCalledWith({
      where: { id: { in: ["kw_milk"] } },
      data: { lastNotifiedAt: expect.any(Date) },
    });
    expect(subscriptionUpdateMany).toHaveBeenCalled();
    expect(deliverOutboundSms).toHaveBeenCalledTimes(2);
    expect(queueMarketingDigestItem).not.toHaveBeenCalled();
  });

  it("UC-SC-102: keyword batch-open at sub-limit queues digest instead of individual SMS", async () => {
    keywordFindMany.mockResolvedValue([
      { id: "kw_milk", keyword: "milk", memberId: "member_kw" },
    ] as never);
    subscriptionFindMany.mockResolvedValue([] as never);
    mockMarketingCounts({
      marketingSentToday: 5,
      keywordAlertsSentToday: 5,
    });

    const result = await dispatchBatchOpenNotifications(
      "batch_1",
      "prod_milk",
      "Farm fresh raw milk",
    );

    expect(result.keywordAlertsDispatched).toBe(1);
    expect(queueMarketingDigestItem).toHaveBeenCalledWith(
      expect.objectContaining({
        personId: "member_kw",
        summary: "Batch: Farm fresh raw milk",
      }),
    );
    expect(deliverOutboundSms).not.toHaveBeenCalled();
  });

  it("UC-SC-103: product subscription at marketing cap queues digest", async () => {
    keywordFindMany.mockResolvedValue([] as never);
    subscriptionFindMany.mockResolvedValue([
      { id: "sub_1", memberId: "member_sub" },
    ] as never);
    mockMarketingCounts({
      marketingSentToday: 10,
      keywordAlertsSentToday: 0,
    });

    const result = await dispatchBatchOpenNotifications(
      "batch_1",
      "prod_milk",
      "Farm fresh raw milk",
    );

    expect(result.productSubscriptionsDispatched).toBe(1);
    expect(queueMarketingDigestItem).toHaveBeenCalledWith(
      expect.objectContaining({
        personId: "member_sub",
        summary: "Subscription: Farm fresh raw milk",
      }),
    );
    expect(deliverOutboundSms).not.toHaveBeenCalled();
  });

  it("defers marketing SMS during member quiet hours when under cap", async () => {
    const quietInstant = new Date("2026-12-10T04:00:00.000Z");

    keywordFindMany.mockResolvedValue([
      { id: "kw_milk", keyword: "milk", memberId: "member_kw" },
    ] as never);
    subscriptionFindMany.mockResolvedValue([] as never);

    deliverOutboundSms.mockImplementation(async (input) => {
      const { deliverOutboundSms: realDeliver } =
        await vi.importActual<typeof import("@/lib/sms/deliver")>(
          "@/lib/sms/deliver",
        );
      return realDeliver({ ...input, now: quietInstant });
    });

    vi.useFakeTimers();
    vi.setSystemTime(quietInstant);
    try {
      const result = await dispatchBatchOpenNotifications(
        "batch_1",
        "prod_milk",
        "Farm fresh raw milk",
      );

      expect(result.keywordAlertsDispatched).toBe(1);
      expect(smsCreate).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            status: "deferred",
            category: "marketing",
          }),
        }),
      );
      expect(sendViaTwilio).not.toHaveBeenCalled();
    } finally {
      vi.useRealTimers();
    }
  });
});
import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/db", () => ({
  prisma: {
    smsMarketingDigestItem: {
      deleteMany: vi.fn(),
    },
  },
}));

import { prisma } from "@/lib/db";

import { runKeywordAlertDailyResetJob } from "./daily-reset-job";

describe("keyword alert daily reset job", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(prisma.smsMarketingDigestItem.deleteMany).mockResolvedValue({
      count: 2,
    });
  });

  it("removes stale digest items and reports implicit counter reset", async () => {
    const result = await runKeywordAlertDailyResetJob();
    expect(result.staleDigestItemsRemoved).toBe(2);
    expect(result.rateLimitCountersReset).toBe(
      "implicit_via_sms_message_calendar_day",
    );
  });
});
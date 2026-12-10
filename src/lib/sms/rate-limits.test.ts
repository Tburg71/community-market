import { describe, expect, it } from "vitest";

import { shouldQueueMarketingDigest } from "@/lib/sms/rate-limits";

describe("shouldQueueMarketingDigest", () => {
  const limits = { marketingPerDay: 10, keywordPerDay: 5 };

  it("queues when marketing cap reached", () => {
    expect(
      shouldQueueMarketingDigest(
        { marketingSentToday: 10, keywordAlertsSentToday: 0 },
        limits,
        "product_subscription",
      ),
    ).toBe(true);
  });

  it("allows marketing below cap", () => {
    expect(
      shouldQueueMarketingDigest(
        { marketingSentToday: 9, keywordAlertsSentToday: 5 },
        limits,
        "product_subscription",
      ),
    ).toBe(false);
  });

  it("queues keyword alerts at keyword sub-limit", () => {
    expect(
      shouldQueueMarketingDigest(
        { marketingSentToday: 3, keywordAlertsSentToday: 5 },
        limits,
        "keyword_alert",
      ),
    ).toBe(true);
  });

  it("allows keyword alert under sub-limit", () => {
    expect(
      shouldQueueMarketingDigest(
        { marketingSentToday: 3, keywordAlertsSentToday: 4 },
        limits,
        "keyword_alert",
      ),
    ).toBe(false);
  });
});
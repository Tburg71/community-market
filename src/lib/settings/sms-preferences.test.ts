import { describe, expect, it } from "vitest";

import { parseSmsPreferencesPatch } from "./sms-preferences";

describe("sms preferences validation", () => {
  it("accepts keyword and product subscription toggles", () => {
    const parsed = parseSmsPreferencesPatch({
      keywordAlertsEnabled: false,
      productSubscriptionsEnabled: true,
    });
    expect(parsed.ok).toBe(true);
  });

  it("rejects unknown fields", () => {
    const parsed = parseSmsPreferencesPatch({ orderUpdatesEnabled: false });
    expect(parsed.ok).toBe(false);
  });
});
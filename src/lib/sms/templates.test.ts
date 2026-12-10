import { describe, expect, it, vi } from "vitest";

vi.mock("@/lib/sms/app-base-url", () => ({
  resolveAppBaseUrl: () => "https://example.test",
}));

import { renderKeywordDigestBody, renderSmsTemplate } from "@/lib/sms/templates";

describe("sms templates", () => {
  it("substitutes variables", () => {
    expect(renderSmsTemplate("Hello {{name}}", { name: "Alex" })).toBe(
      "Hello Alex",
    );
  });

  it("renders keyword digest with first three summaries", () => {
    const body = renderKeywordDigestBody({
      count: 6,
      summaries: ["Milk", "Eggs", "Bread", "Honey"],
    });
    expect(body).toContain("6 new items");
    expect(body).toContain("Milk; Eggs; Bread");
    expect(body).not.toContain("Honey");
    expect(body).toContain("https://example.test/settings/keywords");
  });
});
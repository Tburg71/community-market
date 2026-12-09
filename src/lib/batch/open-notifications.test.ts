import { describe, expect, it } from "vitest";

import { keywordMatchesText } from "@/lib/keyword-alert/match";

describe("keyword match for batch open alerts", () => {
  it("matches case-insensitively within product name", () => {
    expect(keywordMatchesText("MILK", "Farm fresh raw milk")).toBe(true);
    expect(keywordMatchesText("goat", "Pasture goat share")).toBe(true);
    expect(keywordMatchesText("honey", "Raw milk")).toBe(false);
  });
});
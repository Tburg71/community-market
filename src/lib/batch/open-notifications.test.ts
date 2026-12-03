import { describe, expect, it } from "vitest";

function keywordMatchesProductName(keyword: string, productName: string): boolean {
  return productName.toLowerCase().includes(keyword.trim().toLowerCase());
}

describe("keyword match for batch open alerts", () => {
  it("matches case-insensitively within product name", () => {
    expect(keywordMatchesProductName("MILK", "Farm fresh raw milk")).toBe(true);
    expect(keywordMatchesProductName("goat", "Pasture goat share")).toBe(true);
    expect(keywordMatchesProductName("honey", "Raw milk")).toBe(false);
  });
});
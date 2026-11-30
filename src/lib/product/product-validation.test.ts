import { describe, expect, it } from "vitest";

import {
  parseProductCreateBody,
  parseProductPatchBody,
  parseWizardProductBody,
} from "@/lib/product/product-validation";

describe("product validation", () => {
  it("requires at least one channel on create", () => {
    const result = parseProductCreateBody({
      name: "Milk",
      grouping: "food",
      sizeValue: 1,
      sizeUnit: "gal",
      priceCents: null,
      acceptTrade: false,
      auctionEnabled: false,
    });
    expect(result.ok).toBe(false);
  });

  it("accepts buy now price", () => {
    const result = parseProductCreateBody({
      name: "Milk",
      grouping: "food",
      sizeValue: 1,
      sizeUnit: "gal",
      priceCents: 800,
      acceptTrade: false,
      auctionEnabled: false,
    });
    expect(result.ok).toBe(true);
  });

  it("requires unit note for other", () => {
    const result = parseWizardProductBody({
      name: "Hay",
      grouping: "livestock",
      sizeValue: 1,
      sizeUnit: "other",
      acceptTrade: true,
    });
    expect(result.ok).toBe(false);
  });

  it("accepts auction-only channel", () => {
    const result = parseProductPatchBody({
      auctionEnabled: true,
      acceptTrade: false,
      priceCents: null,
    });
    expect(result.ok).toBe(true);
  });
});
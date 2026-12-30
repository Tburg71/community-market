import { describe, expect, it } from "vitest";

import {
  isProductPublishIntent,
  parseProductCreateBody,
  parseProductPatchBody,
  parseWizardProductBody,
  validateProductPublishable,
} from "@/lib/product/product-validation";

describe("product validation", () => {
  it("treats omitted publish as draft intent", () => {
    expect(isProductPublishIntent({ name: "Milk", publish: false })).toBe(
      false,
    );
    expect(isProductPublishIntent({ name: "Milk" })).toBe(false);
    expect(isProductPublishIntent({ name: "Milk", publish: true })).toBe(true);
  });

  it("allows draft create with name only (defaults size and grouping)", () => {
    const result = parseProductCreateBody({
      name: "Milk",
    });
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.value.publish).toBe(false);
      expect(result.value.grouping).toBe("food");
      expect(result.value.sizeValue).toBe(1);
      expect(result.value.sizeUnit).toBe("lb");
    }
  });

  it("allows draft create without sales channels", () => {
    const result = parseProductCreateBody({
      name: "Milk",
      grouping: "food",
      sizeValue: 1,
      sizeUnit: "gal",
      priceCents: null,
      acceptTrade: false,
      auctionEnabled: false,
    });
    expect(result.ok).toBe(true);
  });

  it("requires at least one channel on publish create", () => {
    const result = parseProductCreateBody({
      publish: true,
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

  it("accepts buy now price on publish create", () => {
    const result = parseProductCreateBody({
      publish: true,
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

  it("rejects invalid draft size with a field error", () => {
    const result = parseProductCreateBody({
      name: "Milk",
      sizeValue: Number.NaN,
    });
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.error.fieldErrors.sizeValue).toBeDefined();
    }
  });

  it("requires unit note for other on wizard publish", () => {
    const result = parseWizardProductBody({
      name: "Hay",
      grouping: "livestock",
      sizeValue: 1,
      sizeUnit: "other",
      acceptTrade: true,
    });
    expect(result.ok).toBe(false);
  });

  it("accepts auction-only channel on patch", () => {
    const result = parseProductPatchBody({
      auctionEnabled: true,
      acceptTrade: false,
      priceCents: null,
    });
    expect(result.ok).toBe(true);
  });

  it("treats null sizeValue on patch like create draft (omit invalid)", () => {
    const result = parseProductPatchBody({
      name: "Milk",
      sizeValue: null,
    });
    expect(result.ok).toBe(true);
  });

  it("allows draft patch with editor-shaped body and no sales channels", () => {
    const result = parseProductPatchBody({
      name: "Milk",
      description: null,
      grouping: "food",
      sizeValue: 1,
      sizeUnit: "lb",
      sizeUnitNote: null,
      priceCents: null,
      acceptTrade: false,
      auctionEnabled: false,
      deliveryAvailable: false,
      defaultBatchQuantity: null,
      mediaUploadIds: [],
    });
    expect(result.ok).toBe(true);
  });

  it("rejects food fulfillment kind on livestock create", () => {
    const result = parseProductCreateBody({
      name: "Chickens",
      grouping: "livestock",
      sizeValue: 1,
      sizeUnit: "each",
      acceptTrade: true,
      foodFulfillmentKind: "ready_now",
    });
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.error.fieldErrors.foodFulfillmentKind).toBeDefined();
    }
  });

  it("accepts food fulfillment kind on food publish create", () => {
    const result = parseProductCreateBody({
      publish: true,
      name: "Bread",
      grouping: "food",
      sizeValue: 1,
      sizeUnit: "each",
      priceCents: 500,
      foodFulfillmentKind: "made_for_pickup",
    });
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.value.foodFulfillmentKind).toBe("made_for_pickup");
    }
  });

  it("validateProductPublishable mirrors publish rules", () => {
    expect(
      validateProductPublishable({
        priceCents: null,
        acceptTrade: false,
        auctionEnabled: false,
        sizeUnit: "lb",
        sizeUnitNote: null,
      }).ok,
    ).toBe(false);
    expect(
      validateProductPublishable({
        priceCents: 500,
        acceptTrade: false,
        auctionEnabled: false,
        sizeUnit: "lb",
        sizeUnitNote: null,
      }).ok,
    ).toBe(true);
  });
});
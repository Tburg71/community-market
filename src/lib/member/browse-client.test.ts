import { describe, expect, it } from "vitest";

import type { BrowseCatalogItem } from "@/lib/member/browse-catalog";
import {
  filterBrowseProducts,
  sortBrowseProducts,
} from "@/lib/member/browse-client";

function item(
  overrides: Partial<BrowseCatalogItem> & Pick<BrowseCatalogItem, "id" | "name" | "grouping">,
): BrowseCatalogItem {
  return {
    description: null,
    sizeValue: "1",
    sizeUnit: "gal",
    sizeUnitNote: null,
    priceCents: 1000,
    acceptTrade: false,
    createdAt: "2026-01-01T00:00:00.000Z",
    orderCount: 0,
    thumbnailUrl: null,
    availability: {
      kind: "available",
      label: "Available",
      soonestPickupAt: "2026-01-10T12:00:00.000Z",
    },
    delivery: { shortLabel: "Pickup only", detailLine: "Pickup only" },
    effectiveDelivery: {
      deliveryAvailable: false,
      deliveryRadiusZips: null,
      deliveryFeeCents: null,
    },
    availabilitySuffix: "",
    producer: {
      id: "p1",
      displayName: "Farm",
      trustBadgeTier: "new",
      slug: null,
      logoUrl: null,
      city: null,
      postalCode: null,
    },
    ...overrides,
  };
}

describe("filterBrowseProducts", () => {
  const products = [
    item({ id: "1", name: "Raw milk", grouping: "food" }),
    item({ id: "2", name: "Heritage hog", grouping: "livestock" }),
  ];

  it("filters by grouping", () => {
    const food = filterBrowseProducts(products, "food", "");
    expect(food.map((p) => p.id)).toEqual(["1"]);
  });

  it("searches within grouping scope", () => {
    const all = filterBrowseProducts(products, "all", "milk");
    expect(all.map((p) => p.id)).toEqual(["1"]);
    const livestock = filterBrowseProducts(products, "livestock", "milk");
    expect(livestock).toHaveLength(0);
  });
});

describe("sortBrowseProducts", () => {
  it("sorts by price low to high", () => {
    const products = [
      item({ id: "a", name: "A", grouping: "food", priceCents: 500 }),
      item({ id: "b", name: "B", grouping: "food", priceCents: 100 }),
    ];
    const sorted = sortBrowseProducts(products, "price_low");
    expect(sorted.map((p) => p.id)).toEqual(["b", "a"]);
  });

  it("sorts by most ordered", () => {
    const products = [
      item({ id: "a", name: "A", grouping: "food", orderCount: 1 }),
      item({ id: "b", name: "B", grouping: "food", orderCount: 5 }),
    ];
    const sorted = sortBrowseProducts(products, "most_ordered");
    expect(sorted[0]?.id).toBe("b");
  });
});
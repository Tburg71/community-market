import type { ProductGrouping } from "@prisma/client";

import type { BrowseCatalogItem } from "@/lib/member/browse-catalog";
import type {
  BrowseGroupingFilter,
  BrowseSortOption,
} from "@/lib/member/browse-preferences";

export function filterBrowseProducts(
  products: BrowseCatalogItem[],
  grouping: BrowseGroupingFilter,
  searchQuery: string,
): BrowseCatalogItem[] {
  const q = searchQuery.trim().toLowerCase();
  return products.filter((p) => {
    if (grouping !== "all" && p.grouping !== grouping) {
      return false;
    }
    if (!q) return true;
    const haystack = [
      p.name,
      p.description ?? "",
      p.producer.displayName,
      p.grouping,
    ]
      .join(" ")
      .toLowerCase();
    return haystack.includes(q);
  });
}

function sortKeySoonest(item: BrowseCatalogItem): number {
  const ts = item.availability.soonestPickupAt;
  if (!ts) return Number.MAX_SAFE_INTEGER;
  return new Date(ts).getTime();
}

function sortKeyNewest(item: BrowseCatalogItem): number {
  return -new Date(item.createdAt).getTime();
}

function sortKeyPrice(item: BrowseCatalogItem): number {
  return item.priceCents ?? Number.MAX_SAFE_INTEGER;
}

function sortKeyMostOrdered(item: BrowseCatalogItem): number {
  return -item.orderCount;
}

export function sortBrowseProducts(
  products: BrowseCatalogItem[],
  sort: BrowseSortOption,
): BrowseCatalogItem[] {
  const copy = [...products];
  copy.sort((a, b) => {
    switch (sort) {
      case "soonest_pickup":
        return sortKeySoonest(a) - sortKeySoonest(b);
      case "newest":
        return sortKeyNewest(a) - sortKeyNewest(b);
      case "price_low":
        return sortKeyPrice(a) - sortKeyPrice(b);
      case "price_high":
        return sortKeyPrice(b) - sortKeyPrice(a);
      case "most_ordered":
        return sortKeyMostOrdered(a) - sortKeyMostOrdered(b);
      default:
        return 0;
    }
  });
  return copy;
}

export function groupingLabel(grouping: ProductGrouping): string {
  return grouping === "livestock" ? "Livestock" : "Food";
}
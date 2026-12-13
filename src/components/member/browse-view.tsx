"use client";

import { useCallback, useEffect, useMemo, useState } from "react";

import { ProductCard } from "@/components/member/product-card";
import { PageLoadingSkeleton } from "@/components/ui/page-loading-skeleton";
import type { BrowseCatalogItem } from "@/lib/member/browse-catalog";
import {
  filterBrowseProducts,
  sortBrowseProducts,
} from "@/lib/member/browse-client";
import type {
  BrowseGroupingFilter,
  BrowseSortOption,
} from "@/lib/member/browse-preferences";
import { BROWSE_CATALOG_DEFAULT_LIMIT } from "@/lib/member/browse-pagination";
import { BROWSE_GROUPING_FILTERS, BROWSE_SORT_OPTIONS } from "@/lib/member/browse-preferences";

const SORT_LABELS: Record<BrowseSortOption, string> = {
  soonest_pickup: "Soonest pickup",
  newest: "Newest",
  price_low: "Price low → high",
  price_high: "Price high → low",
  most_ordered: "Most ordered",
};

const GROUPING_LABELS: Record<BrowseGroupingFilter, string> = {
  all: "All",
  food: "Food",
  livestock: "Livestock",
};

type BrowseMemberPrefs = {
  postalCode: string | null;
  browseGroupingFilter: BrowseGroupingFilter;
  browseSortOption: BrowseSortOption;
};

type BrowsePageResponse = {
  member: BrowseMemberPrefs;
  products: BrowseCatalogItem[];
  pagination: {
    nextCursor: string | null;
    hasMore: boolean;
  };
};

function mergeBrowseProducts(
  existing: BrowseCatalogItem[],
  incoming: BrowseCatalogItem[],
): BrowseCatalogItem[] {
  if (incoming.length === 0) return existing;
  const seen = new Set(existing.map((p) => p.id));
  const merged = [...existing];
  for (const product of incoming) {
    if (seen.has(product.id)) continue;
    seen.add(product.id);
    merged.push(product);
  }
  return merged;
}

export function BrowseView() {
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loadMoreError, setLoadMoreError] = useState<string | null>(null);
  const [loadedProducts, setLoadedProducts] = useState<BrowseCatalogItem[]>([]);
  const [nextCursor, setNextCursor] = useState<string | null>(null);
  const [hasMore, setHasMore] = useState(false);
  const [grouping, setGrouping] = useState<BrowseGroupingFilter>("food");
  const [sort, setSort] = useState<BrowseSortOption>("soonest_pickup");
  const [searchInput, setSearchInput] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");

  useEffect(() => {
    const id = window.setTimeout(() => setDebouncedSearch(searchInput), 300);
    return () => window.clearTimeout(id);
  }, [searchInput]);

  const persistPreferences = useCallback(
    async (patch: {
      browseGroupingFilter?: BrowseGroupingFilter;
      browseSortOption?: BrowseSortOption;
    }) => {
      await fetch("/api/member/browse-preferences", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(patch),
      });
    },
    [],
  );

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const params = new URLSearchParams({
          limit: String(BROWSE_CATALOG_DEFAULT_LIMIT),
        });
        const res = await fetch(`/api/member/browse?${params.toString()}`);
        if (!res.ok) {
          throw new Error("Could not load products");
        }
        const data = (await res.json()) as BrowsePageResponse;
        if (cancelled) return;
        setLoadedProducts(data.products);
        setNextCursor(data.pagination.nextCursor);
        setHasMore(data.pagination.hasMore);
        setGrouping(data.member.browseGroupingFilter);
        setSort(data.member.browseSortOption);
        setLoading(false);
      } catch {
        if (!cancelled) {
          setError("Could not load products. Try again.");
          setLoading(false);
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const loadMore = useCallback(async () => {
    if (!hasMore || loadingMore || !nextCursor) return;
    setLoadingMore(true);
    setLoadMoreError(null);
    try {
      const params = new URLSearchParams({
        limit: String(BROWSE_CATALOG_DEFAULT_LIMIT),
        cursor: nextCursor,
      });
      const res = await fetch(`/api/member/browse?${params.toString()}`);
      if (!res.ok) {
        throw new Error("Could not load more products");
      }
      const data = (await res.json()) as BrowsePageResponse;
      setLoadedProducts((prev) => mergeBrowseProducts(prev, data.products));
      setNextCursor(data.pagination.nextCursor);
      setHasMore(data.pagination.hasMore);
    } catch {
      setLoadMoreError("Could not load more. Try again.");
    } finally {
      setLoadingMore(false);
    }
  }, [hasMore, loadingMore, nextCursor]);

  // Search and grouping filters apply to products loaded so far (server pages append).
  const visible = useMemo(() => {
    const filtered = filterBrowseProducts(
      loadedProducts,
      grouping,
      debouncedSearch,
    );
    return sortBrowseProducts(filtered, sort);
  }, [loadedProducts, grouping, sort, debouncedSearch]);

  const onGroupingChange = (value: BrowseGroupingFilter) => {
    setGrouping(value);
    void persistPreferences({ browseGroupingFilter: value });
  };

  const onSortChange = (value: BrowseSortOption) => {
    setSort(value);
    void persistPreferences({ browseSortOption: value });
  };

  if (loading) {
    return <PageLoadingSkeleton />;
  }

  if (error) {
    return <p className="px-4 py-6 text-sm text-danger">{error}</p>;
  }

  const showGrouping = grouping === "all";
  const emptyAll = loadedProducts.length === 0;
  const emptyFiltered = !emptyAll && visible.length === 0;

  return (
    <div className="flex flex-col gap-4 px-4 py-4 pb-24">
      <label className="sr-only" htmlFor="browse-search">
        Search products
      </label>
      <input
        id="browse-search"
        type="search"
        placeholder="Search products…"
        value={searchInput}
        onChange={(e) => setSearchInput(e.target.value)}
        className="h-11 w-full rounded-md border border-neutral-200 bg-white px-3 text-base text-neutral-900 placeholder:text-neutral-500"
        autoComplete="off"
      />

      <div className="flex flex-wrap gap-2" role="tablist" aria-label="Grouping">
        {BROWSE_GROUPING_FILTERS.map((key) => {
          const selected = grouping === key;
          return (
            <button
              key={key}
              type="button"
              role="tab"
              aria-selected={selected}
              onClick={() => onGroupingChange(key)}
              className={`min-h-11 rounded-full border px-4 text-sm font-semibold ${
                selected
                  ? "border-primary bg-primary text-white"
                  : "border-neutral-200 bg-white text-neutral-900"
              }`}
            >
              {GROUPING_LABELS[key]}
            </button>
          );
        })}
      </div>

      <label className="flex flex-col gap-1 text-sm font-semibold text-neutral-900">
        Sort
        <select
          value={sort}
          onChange={(e) => onSortChange(e.target.value as BrowseSortOption)}
          className="h-11 rounded-md border border-neutral-200 bg-white px-3 text-sm font-normal text-neutral-900"
        >
          {BROWSE_SORT_OPTIONS.map((opt) => (
            <option key={opt} value={opt}>
              {SORT_LABELS[opt]}
            </option>
          ))}
        </select>
      </label>

      {emptyAll ? (
        <p className="text-sm text-neutral-700">No products available yet.</p>
      ) : null}

      {emptyFiltered ? (
        <div className="rounded-md border border-neutral-200 bg-white p-4 text-sm text-neutral-700">
          <p>No products match your filters.</p>
          <button
            type="button"
            className="mt-2 min-h-11 font-semibold text-primary"
            onClick={() => {
              setSearchInput("");
              onGroupingChange("all");
            }}
          >
            Clear filters
          </button>
        </div>
      ) : null}

      <ul className="flex flex-col gap-3">
        {visible.map((product) => (
          <li key={product.id}>
            <ProductCard product={product} showGrouping={showGrouping} />
          </li>
        ))}
      </ul>

      {hasMore ? (
        <div className="flex flex-col items-center gap-2">
          {loadMoreError ? (
            <p className="text-sm text-danger">{loadMoreError}</p>
          ) : null}
          <button
            type="button"
            onClick={() => void loadMore()}
            disabled={loadingMore}
            className="min-h-11 w-full rounded-md border border-neutral-200 bg-white px-4 text-sm font-semibold text-neutral-900 disabled:opacity-60"
          >
            {loadingMore ? "Loading…" : "Load more"}
          </button>
          {debouncedSearch ? (
            <p className="text-center text-xs text-neutral-600">
              Search covers products loaded so far. Load more to include additional
              products.
            </p>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
"use client";

import { useCallback, useEffect, useMemo, useState } from "react";

import { ProductCard } from "@/components/member/product-card";
import type { BrowseCatalogItem } from "@/lib/member/browse-catalog";
import {
  filterBrowseProducts,
  sortBrowseProducts,
} from "@/lib/member/browse-client";
import type {
  BrowseGroupingFilter,
  BrowseSortOption,
} from "@/lib/member/browse-preferences";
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

type BrowsePayload = {
  member: {
    postalCode: string | null;
    browseGroupingFilter: BrowseGroupingFilter;
    browseSortOption: BrowseSortOption;
  };
  products: BrowseCatalogItem[];
};

export function BrowseView() {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [catalog, setCatalog] = useState<BrowsePayload | null>(null);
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
        const res = await fetch("/api/member/browse");
        if (!res.ok) {
          throw new Error("Could not load products");
        }
        const data = (await res.json()) as BrowsePayload;
        if (cancelled) return;
        setCatalog(data);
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

  const visible = useMemo(() => {
    if (!catalog) return [];
    const filtered = filterBrowseProducts(
      catalog.products,
      grouping,
      debouncedSearch,
    );
    return sortBrowseProducts(filtered, sort);
  }, [catalog, grouping, sort, debouncedSearch]);

  const onGroupingChange = (value: BrowseGroupingFilter) => {
    setGrouping(value);
    void persistPreferences({ browseGroupingFilter: value });
  };

  const onSortChange = (value: BrowseSortOption) => {
    setSort(value);
    void persistPreferences({ browseSortOption: value });
  };

  if (loading) {
    return (
      <p className="px-4 py-6 text-sm text-neutral-700" role="status">
        Loading products…
      </p>
    );
  }

  if (error) {
    return <p className="px-4 py-6 text-sm text-danger">{error}</p>;
  }

  const showGrouping = grouping === "all";
  const emptyAll = catalog?.products.length === 0;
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
            className="mt-2 font-semibold text-primary"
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
    </div>
  );
}
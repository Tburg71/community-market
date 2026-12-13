import { describe, expect, it } from "vitest";

import {
  BROWSE_CATALOG_DEFAULT_LIMIT,
  BROWSE_CATALOG_MAX_LIMIT,
  browseCatalogContinuation,
  parseBrowseCatalogPagination,
  resolveBrowseCatalogLimit,
} from "@/lib/member/browse-pagination";

describe("resolveBrowseCatalogLimit", () => {
  it("uses default when omitted", () => {
    expect(resolveBrowseCatalogLimit(undefined)).toBe(BROWSE_CATALOG_DEFAULT_LIMIT);
  });

  it("clamps to max", () => {
    expect(resolveBrowseCatalogLimit(999)).toBe(BROWSE_CATALOG_MAX_LIMIT);
  });

  it("allows minimum of 1", () => {
    expect(resolveBrowseCatalogLimit(1)).toBe(1);
  });
});

describe("parseBrowseCatalogPagination", () => {
  it("parses defaults", () => {
    const parsed = parseBrowseCatalogPagination(new URLSearchParams());
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) return;
    expect(parsed.value.limit).toBe(BROWSE_CATALOG_DEFAULT_LIMIT);
    expect(parsed.value.cursor).toBeUndefined();
  });

  it("parses limit and cursor", () => {
    const parsed = parseBrowseCatalogPagination(
      new URLSearchParams({ limit: "12", cursor: "prod_abc" }),
    );
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) return;
    expect(parsed.value).toEqual({ limit: 12, cursor: "prod_abc" });
  });

  it("rejects invalid limit", () => {
    expect(
      parseBrowseCatalogPagination(new URLSearchParams({ limit: "0" })).ok,
    ).toBe(false);
    expect(
      parseBrowseCatalogPagination(new URLSearchParams({ limit: "nope" })).ok,
    ).toBe(false);
    expect(
      parseBrowseCatalogPagination(
        new URLSearchParams({ limit: String(BROWSE_CATALOG_MAX_LIMIT + 1) }),
      ).ok,
    ).toBe(false);
  });
});

describe("browseCatalogContinuation", () => {
  it("signals no more when page is short", () => {
    expect(browseCatalogContinuation(["a", "b"], 24)).toEqual({
      nextCursor: null,
      hasMore: false,
    });
  });

  it("truncates and returns cursor when over limit", () => {
    const ids = Array.from({ length: 25 }, (_, i) => `id-${i}`);
    expect(browseCatalogContinuation(ids, 24)).toEqual({
      nextCursor: "id-23",
      hasMore: true,
    });
  });
});
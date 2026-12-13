export const BROWSE_CATALOG_DEFAULT_LIMIT = 24;
export const BROWSE_CATALOG_MAX_LIMIT = 48;

export type BrowseCatalogPagination = {
  limit: number;
  cursor?: string;
};

export type BrowseCatalogPaginationResult = {
  nextCursor: string | null;
  hasMore: boolean;
};

export function resolveBrowseCatalogLimit(limit: number | undefined): number {
  if (limit === undefined) {
    return BROWSE_CATALOG_DEFAULT_LIMIT;
  }
  return Math.min(Math.max(limit, 1), BROWSE_CATALOG_MAX_LIMIT);
}

export function parseBrowseCatalogPagination(
  searchParams: URLSearchParams,
): { ok: true; value: BrowseCatalogPagination } | { ok: false } {
  const limitRaw = searchParams.get("limit");
  const cursorRaw = searchParams.get("cursor");

  let limit: number | undefined;
  if (limitRaw !== null && limitRaw !== "") {
    limit = Number.parseInt(limitRaw, 10);
    if (!Number.isFinite(limit) || limit < 1 || limit > BROWSE_CATALOG_MAX_LIMIT) {
      return { ok: false };
    }
  }

  let cursor: string | undefined;
  if (cursorRaw !== null && cursorRaw !== "") {
    const trimmed = cursorRaw.trim();
    if (trimmed.length === 0 || trimmed.length > 128) {
      return { ok: false };
    }
    cursor = trimmed;
  }

  return {
    ok: true,
    value: {
      limit: resolveBrowseCatalogLimit(limit),
      ...(cursor !== undefined ? { cursor } : {}),
    },
  };
}

/** Derive continuation metadata from a page fetched with `take = limit + 1`. */
export function browseCatalogContinuation(
  productIds: string[],
  requestedLimit: number,
): BrowseCatalogPaginationResult {
  const hasMore = productIds.length > requestedLimit;
  const pageIds = hasMore ? productIds.slice(0, requestedLimit) : productIds;
  const nextCursor =
    hasMore && pageIds.length > 0 ? pageIds[pageIds.length - 1]! : null;
  return { nextCursor, hasMore };
}
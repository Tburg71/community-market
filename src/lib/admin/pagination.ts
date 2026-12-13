export const ADMIN_LIST_DEFAULT_LIMIT = 25;
export const ADMIN_LIST_MAX_LIMIT = 50;

export type AdminPaginatedResult<T> = {
  items: T[];
  nextCursor: string | null;
};

/** Load-more cursor: zero-based page index (each page adds another `limit` rows from the start). */
export function parseAdminListPageCursor(raw: string | undefined): number {
  if (!raw) return 0;
  const n = Number.parseInt(raw, 10);
  if (!Number.isFinite(n) || n < 0 || n > 10_000) return 0;
  return n;
}

export function normalizeAdminListLimit(raw: number | undefined): number {
  return Math.min(
    Math.max(raw ?? ADMIN_LIST_DEFAULT_LIMIT, 1),
    ADMIN_LIST_MAX_LIMIT,
  );
}

export function adminListTakeForPage(pageIndex: number, pageSize: number): number {
  return pageSize * (pageIndex + 1);
}

export function adminListNextPageCursor(
  pageIndex: number,
  hasMore: boolean,
): string | null {
  return hasMore ? String(pageIndex + 1) : null;
}
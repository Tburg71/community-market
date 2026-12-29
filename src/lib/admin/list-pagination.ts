export type AdminCursorListResult<T> = {
  items: T[];
  nextCursor: string | null;
  totalCount: number;
};

export function clampAdminListLimit(
  limit: number | undefined,
  defaultLimit: number,
  maxLimit: number,
): number {
  return Math.min(Math.max(limit ?? defaultLimit, 1), maxLimit);
}

export function nextCursorFromPage<T extends { id: string }>(
  items: T[],
  limit: number,
): string | null {
  if (items.length < limit) return null;
  return items[items.length - 1]?.id ?? null;
}

export function adminListCountHint(
  loadedCount: number,
  totalCount: number,
  singular: string,
  plural?: string,
): string {
  const pluralLabel = plural ?? `${singular}s`;
  if (totalCount === 0) return "";
  if (loadedCount >= totalCount) {
    const label = totalCount === 1 ? singular : pluralLabel;
    return `Showing ${totalCount} ${label}`;
  }
  return `Showing ${loadedCount} of ${totalCount} ${pluralLabel}`;
}
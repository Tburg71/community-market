/** Default page size for GET /api/feedback (matches server default in queries.ts). */
export const FEEDBACK_BOARD_PAGE_SIZE = 50;

export type FeedbackBoardListParams = {
  status?: string;
  limit?: number;
  offset?: number;
};

/**
 * Build query string for the member feedback board list API.
 */
export function buildFeedbackBoardQuery(params: FeedbackBoardListParams): string {
  const search = new URLSearchParams();
  if (params.status) search.set("status", params.status);
  if (params.limit !== undefined) search.set("limit", String(params.limit));
  if (params.offset !== undefined) search.set("offset", String(params.offset));
  return search.toString();
}

/**
 * True when the last fetch returned a full page (more items may exist).
 */
export function feedbackBoardHasMorePage(
  fetchedCount: number,
  pageSize: number = FEEDBACK_BOARD_PAGE_SIZE,
): boolean {
  return fetchedCount >= pageSize;
}

/**
 * Append a page of items without duplicate ids (e.g. after vote reorder).
 */
export function appendFeedbackBoardPage<T extends { id: string }>(
  existing: T[],
  page: T[],
): T[] {
  if (page.length === 0) return existing;
  const seen = new Set(existing.map((row) => row.id));
  const merged = [...existing];
  for (const row of page) {
    if (!seen.has(row.id)) {
      seen.add(row.id);
      merged.push(row);
    }
  }
  return merged;
}
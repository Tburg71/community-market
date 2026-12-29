"use client";

import { adminListCountHint } from "@/lib/admin/list-pagination";

type AdminLoadMoreFooterProps = {
  countHint: string;
  nextCursor: string | null;
  loadingMore: boolean;
  loadMoreError: string | null;
  onLoadMore: () => void;
};

export function formatAdminLoadMoreCountHint(
  loadedCount: number,
  totalCount: number,
  singular: string,
  plural?: string,
): string {
  return adminListCountHint(loadedCount, totalCount, singular, plural);
}

export function AdminLoadMoreFooter({
  countHint,
  nextCursor,
  loadingMore,
  loadMoreError,
  onLoadMore,
}: AdminLoadMoreFooterProps) {
  if (!countHint && !nextCursor) return null;

  return (
    <div className="space-y-2">
      {countHint ? (
        <p className="text-sm text-neutral-600" aria-live="polite">
          {countHint}
        </p>
      ) : null}
      {nextCursor ? (
        <>
          <button
            type="button"
            onClick={onLoadMore}
            disabled={loadingMore}
            className="min-h-11 w-full rounded-md border border-neutral-300 bg-white px-4 text-sm font-semibold text-neutral-800 shadow-sm hover:bg-neutral-50 disabled:opacity-60"
          >
            {loadingMore ? "Loading…" : "Load more"}
          </button>
          {loadMoreError ? (
            <p className="text-center text-sm text-red-700" role="alert">
              {loadMoreError}
            </p>
          ) : null}
        </>
      ) : null}
    </div>
  );
}
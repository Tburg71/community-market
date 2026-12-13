"use client";

import { useEffect, useState } from "react";

type CursorListResponse<TSerialized> = {
  nextCursor: string | null;
  totalCount: number;
} & Record<string, TSerialized[] | string | number | null>;

export function useAdminCursorList<TClient, TSerialized>(config: {
  listKey: keyof CursorListResponse<TSerialized>;
  initialItems: TClient[];
  initialNextCursor: string | null;
  initialTotalCount: number;
  resetKey: string;
  buildUrl: (cursor: string) => string;
  deserialize: (item: TSerialized) => TClient;
  errorMessage: string;
}) {
  const [items, setItems] = useState<TClient[]>(config.initialItems);
  const [nextCursor, setNextCursor] = useState<string | null>(
    config.initialNextCursor,
  );
  const [totalCount, setTotalCount] = useState(config.initialTotalCount);
  const [loadingMore, setLoadingMore] = useState(false);
  const [loadMoreError, setLoadMoreError] = useState<string | null>(null);

  const {
    initialItems,
    initialNextCursor,
    initialTotalCount,
    resetKey,
  } = config;

  useEffect(() => {
    setItems(initialItems);
    setNextCursor(initialNextCursor);
    setTotalCount(initialTotalCount);
    setLoadMoreError(null);
  }, [initialItems, initialNextCursor, initialTotalCount, resetKey]);

  async function loadMore() {
    if (!nextCursor || loadingMore) return;
    setLoadingMore(true);
    setLoadMoreError(null);
    try {
      const response = await fetch(config.buildUrl(nextCursor));
      if (!response.ok) {
        throw new Error(config.errorMessage);
      }
      const body = (await response.json()) as CursorListResponse<TSerialized>;
      const pageItems = body[config.listKey];
      if (!Array.isArray(pageItems)) {
        throw new Error(config.errorMessage);
      }
      setItems((prev) => [
        ...prev,
        ...pageItems.map((item) => config.deserialize(item)),
      ]);
      setNextCursor(body.nextCursor);
      setTotalCount(body.totalCount);
    } catch {
      setLoadMoreError(config.errorMessage);
    } finally {
      setLoadingMore(false);
    }
  }

  return {
    items,
    nextCursor,
    totalCount,
    loadingMore,
    loadMoreError,
    loadMore: () => void loadMore(),
  };
}
"use client";

import { useCallback, useRef, useState } from "react";

const PULL_THRESHOLD_PX = 72;

export function usePullToRefresh(onRefresh: () => Promise<void>) {
  const [pullDistance, setPullDistance] = useState(0);
  const [refreshing, setRefreshing] = useState(false);
  const startY = useRef<number | null>(null);
  const pulling = useRef(false);

  const onTouchStart = useCallback((event: React.TouchEvent) => {
    if (window.scrollY > 0 || refreshing) return;
    startY.current = event.touches[0]?.clientY ?? null;
    pulling.current = startY.current !== null;
  }, [refreshing]);

  const onTouchMove = useCallback((event: React.TouchEvent) => {
    if (!pulling.current || startY.current === null || refreshing) return;
    if (window.scrollY > 0) {
      pulling.current = false;
      setPullDistance(0);
      return;
    }
    const y = event.touches[0]?.clientY ?? startY.current;
    const delta = Math.max(0, y - startY.current);
    if (delta > 0) {
      setPullDistance(Math.min(delta, PULL_THRESHOLD_PX * 1.5));
    }
  }, [refreshing]);

  const onTouchEnd = useCallback(async () => {
    if (!pulling.current) return;
    pulling.current = false;
    startY.current = null;

    if (pullDistance >= PULL_THRESHOLD_PX && !refreshing) {
      setRefreshing(true);
      try {
        await onRefresh();
      } finally {
        setRefreshing(false);
      }
    }
    setPullDistance(0);
  }, [onRefresh, pullDistance, refreshing]);

  return {
    pullDistance,
    refreshing,
    pullHandlers: {
      onTouchStart,
      onTouchMove,
      onTouchEnd,
    },
  };
}
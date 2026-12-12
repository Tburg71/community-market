"use client";

import { useEffect, useState } from "react";

import { OfflineShell } from "@/components/pwa/offline-shell";
import {
  isBrowserOffline,
  shouldShowOfflineShell,
} from "@/lib/pwa/offline-error";

type OfflineAwareErrorBoundaryProps = {
  error: Error & { digest?: string };
  reset: () => void;
  logLabel: string;
};

/**
 * Route-level error UI: offline shell when the client is offline (including Wi‑Fi off
 * with localhost still reachable — SSR may fail with a DB error instead of a network error).
 */
export function OfflineAwareErrorBoundary({
  error,
  reset,
  logLabel,
}: OfflineAwareErrorBoundaryProps) {
  const [offline, setOffline] = useState(() => isBrowserOffline());

  useEffect(() => {
    setOffline(isBrowserOffline());
    const onOnline = () => setOffline(false);
    const onOffline = () => setOffline(true);
    window.addEventListener("online", onOnline);
    window.addEventListener("offline", onOffline);
    return () => {
      window.removeEventListener("online", onOnline);
      window.removeEventListener("offline", onOffline);
    };
  }, []);

  useEffect(() => {
    console.error(logLabel, error.digest ?? error.message);
  }, [error, logLabel]);

  if (offline && shouldShowOfflineShell()) {
    return <OfflineShell onRetry={() => window.location.reload()} />;
  }

  return (
    <main className="flex min-h-dvh items-center justify-center bg-[#fafaf8] px-6 py-8">
      <div className="w-full max-w-[360px] text-center">
        <h1 className="mb-2 text-lg font-semibold text-[#1a1a1a]">
          Something went wrong
        </h1>
        <p className="mb-6 text-sm text-[#4a4a4a]">
          We couldn&apos;t load this page. Check your connection and try again.
        </p>
        <button
          type="button"
          onClick={() => reset()}
          className="min-h-12 w-full rounded-xl bg-[#1f5c3a] px-4 py-3 text-base font-semibold text-white"
        >
          Try again
        </button>
      </div>
    </main>
  );
}
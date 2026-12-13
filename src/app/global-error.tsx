"use client";

import * as Sentry from "@sentry/nextjs";
import { useEffect, useState } from "react";

import { OfflineShell } from "@/components/pwa/offline-shell";
import {
  isBrowserOffline,
  shouldShowOfflineShell,
} from "@/lib/pwa/offline-error";

type GlobalErrorProps = {
  error: Error & { digest?: string };
  reset: () => void;
};

/**
 * Root error boundary. When the server fails while the client is offline (no SW
 * fallback yet, or dev without precache), show the offline shell instead of a digest.
 */
export default function GlobalError({ error, reset }: GlobalErrorProps) {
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
    Sentry.captureException(error);
    console.error("[app] global error", error.digest ?? error.message);
  }, [error]);

  if (offline && shouldShowOfflineShell()) {
    return (
      <html lang="en">
        <body className="font-sans antialiased">
          <OfflineShell onRetry={() => window.location.reload()} />
        </body>
      </html>
    );
  }

  return (
    <html lang="en">
      <body className="flex min-h-dvh items-center justify-center bg-[#fafaf8] px-6 font-sans antialiased">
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
      </body>
    </html>
  );
}
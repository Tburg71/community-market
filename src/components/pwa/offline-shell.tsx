"use client";

import { AlertCircle } from "lucide-react";

type OfflineShellProps = {
  onRetry: () => void;
};

/**
 * Full-screen offline message (ui.md §2 error state). Mirrors public/offline.html.
 */
export function OfflineShell({ onRetry }: OfflineShellProps) {
  return (
    <main className="flex min-h-dvh items-center justify-center bg-[#fafaf8] px-6 py-8">
      <div className="w-full max-w-[360px] text-center">
        <AlertCircle
          className="mx-auto mb-4 h-12 w-12 text-[#c62828]"
          aria-hidden
        />
        <h1 className="mb-2 text-lg font-semibold leading-snug text-[#1a1a1a]">
          You&apos;re offline
        </h1>
        <p className="mb-6 text-sm leading-normal text-[#4a4a4a]">
          Check your connection and try again. Your orders and account data are
          not available while offline.
        </p>
        <button
          type="button"
          onClick={onRetry}
          className="min-h-12 w-full rounded-xl bg-[#1f5c3a] px-4 py-3 text-base font-semibold text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1f5c3a]"
        >
          Try again
        </button>
      </div>
    </main>
  );
}
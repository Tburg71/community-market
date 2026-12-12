"use client";

import { OfflineAwareErrorBoundary } from "@/components/pwa/offline-aware-error-boundary";

type ErrorProps = {
  error: Error & { digest?: string };
  reset: () => void;
};

export default function AppError({ error, reset }: ErrorProps) {
  return (
    <OfflineAwareErrorBoundary
      error={error}
      reset={reset}
      logLabel="[app] route error"
    />
  );
}
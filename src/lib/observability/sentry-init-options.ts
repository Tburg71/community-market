import type { BrowserOptions, EdgeOptions, NodeOptions } from "@sentry/nextjs";

import {
  scrubSentryBreadcrumb,
  scrubSentryEvent,
} from "@/lib/observability/sentry-privacy";

export function getServerSentryDsn(): string | undefined {
  const dsn = process.env.SENTRY_DSN?.trim();
  return dsn || undefined;
}

export function getClientSentryDsn(): string | undefined {
  const publicDsn = process.env.NEXT_PUBLIC_SENTRY_DSN?.trim();
  if (publicDsn) return publicDsn;
  return getServerSentryDsn();
}

export function getSentryEnvironment(): string {
  return (
    process.env.SENTRY_ENVIRONMENT?.trim() ||
    process.env.VERCEL_ENV ||
    process.env.NODE_ENV ||
    "development"
  );
}

function tracesSampleRate(): number {
  if (!getServerSentryDsn() && !getClientSentryDsn()) {
    return 0;
  }
  if (process.env.NODE_ENV === "development") {
    return 0;
  }
  return 0.1;
}

const sharedInit = {
  environment: getSentryEnvironment(),
  sendDefaultPii: false,
  tracesSampleRate: tracesSampleRate(),
  beforeSend(event: Parameters<NonNullable<NodeOptions["beforeSend"]>>[0]) {
    return scrubSentryEvent(event);
  },
  beforeBreadcrumb(breadcrumb: Parameters<NonNullable<NodeOptions["beforeBreadcrumb"]>>[0]) {
    return scrubSentryBreadcrumb(breadcrumb);
  },
} as const;

export function buildServerSentryOptions(): NodeOptions {
  return {
    ...sharedInit,
    dsn: getServerSentryDsn(),
  };
}

export function buildEdgeSentryOptions(): EdgeOptions {
  return {
    ...sharedInit,
    dsn: getServerSentryDsn(),
  };
}

export function buildClientSentryOptions(): BrowserOptions {
  return {
    ...sharedInit,
    dsn: getClientSentryDsn(),
    replaysSessionSampleRate: 0,
    replaysOnErrorSampleRate: 0,
  };
}
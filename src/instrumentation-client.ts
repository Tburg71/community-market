import * as Sentry from "@sentry/nextjs";

import { buildClientSentryOptions } from "@/lib/observability/sentry-init-options";

Sentry.init(buildClientSentryOptions());

export const onRouterTransitionStart = Sentry.captureRouterTransitionStart;
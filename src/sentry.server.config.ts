import * as Sentry from "@sentry/nextjs";

import { buildServerSentryOptions } from "@/lib/observability/sentry-init-options";

Sentry.init(buildServerSentryOptions());
import * as Sentry from "@sentry/nextjs";

import { buildEdgeSentryOptions } from "@/lib/observability/sentry-init-options";

Sentry.init(buildEdgeSentryOptions());
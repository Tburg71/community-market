import * as Sentry from "@sentry/nextjs";

/** Safe string/number/boolean tags for Sentry — never pass phone, email, or message body. */
export type SafeErrorContext = Record<
  string,
  string | number | boolean | undefined
>;

export function reportServerError(
  error: unknown,
  context?: SafeErrorContext,
): void {
  if (!process.env.SENTRY_DSN?.trim()) {
    return;
  }

  Sentry.withScope((scope) => {
    if (context) {
      for (const [key, value] of Object.entries(context)) {
        if (value !== undefined) {
          scope.setExtra(key, value);
        }
      }
    }
    if (error instanceof Error) {
      Sentry.captureException(error);
    } else {
      Sentry.captureMessage(String(error), "error");
    }
  });
}

export function reportServerMessage(
  message: string,
  level: "warning" | "error" = "warning",
  context?: SafeErrorContext,
): void {
  if (!process.env.SENTRY_DSN?.trim()) {
    return;
  }

  Sentry.withScope((scope) => {
    if (context) {
      for (const [key, value] of Object.entries(context)) {
        if (value !== undefined) {
          scope.setExtra(key, value);
        }
      }
    }
    Sentry.captureMessage(message, level);
  });
}
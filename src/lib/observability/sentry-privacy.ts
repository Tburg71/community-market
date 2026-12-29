/** Subset of Sentry error payload fields we mutate before send. */
export type ScrubbableErrorEvent = {
  user?: Record<string, unknown>;
  request?: {
    cookies?: unknown;
    headers?: Record<string, string | undefined>;
    data?: unknown;
  };
  extra?: Record<string, unknown>;
  contexts?: Record<string, unknown>;
};

export type ScrubbableBreadcrumb = {
  category?: string;
  message?: string;
  data?: Record<string, unknown>;
};

const SENSITIVE_KEY =
  /^(password|token|secret|authorization|cookie|body|phone|phoneE164|to|email|displayName|postalCode|zip|smsBody|messageBody)$/i;

const E164_PATTERN = /\+[1-9]\d{6,14}\b/g;

/** Keys and patterns we never want in Sentry payloads. */
export function scrubSensitiveValue(
  key: string,
  value: unknown,
): unknown {
  if (SENSITIVE_KEY.test(key)) {
    return "[Filtered]";
  }
  if (typeof value === "string") {
    return value.replace(E164_PATTERN, "[Filtered-phone]");
  }
  return value;
}

function scrubObject(obj: Record<string, unknown>): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(obj)) {
    if (value && typeof value === "object" && !Array.isArray(value)) {
      out[key] = scrubObject(value as Record<string, unknown>);
    } else {
      out[key] = scrubSensitiveValue(key, value);
    }
  }
  return out;
}

export function scrubSentryEvent<T extends ScrubbableErrorEvent>(event: T): T {
  if (event.user) {
    delete event.user.email;
    delete event.user.ip_address;
    delete event.user.username;
  }

  if (event.request) {
    delete event.request.cookies;
    if (event.request.headers) {
      const headers = { ...event.request.headers };
      delete headers.cookie;
      delete headers.authorization;
      event.request.headers = headers;
    }
    if (event.request.data && typeof event.request.data === "object") {
      event.request.data = scrubObject(
        event.request.data as Record<string, unknown>,
      );
    }
  }

  if (event.extra) {
    event.extra = scrubObject(event.extra as Record<string, unknown>);
  }

  if (event.contexts) {
    for (const [name, ctx] of Object.entries(event.contexts)) {
      if (ctx && typeof ctx === "object") {
        event.contexts[name] = scrubObject(ctx as Record<string, unknown>);
      }
    }
  }

  return event;
}

export function scrubSentryBreadcrumb<T extends ScrubbableBreadcrumb>(
  breadcrumb: T,
): T | null {
  const message = breadcrumb.message ?? "";
  const category = breadcrumb.category ?? "";

  if (
    category === "console" &&
    (message.includes("sms") ||
      message.includes("twilio") ||
      message.includes("otp"))
  ) {
    return null;
  }

  if (breadcrumb.data && typeof breadcrumb.data === "object") {
    breadcrumb.data = scrubObject(
      breadcrumb.data as Record<string, unknown>,
    );
  }

  if (typeof breadcrumb.message === "string") {
    breadcrumb.message = breadcrumb.message.replace(
      E164_PATTERN,
      "[Filtered-phone]",
    );
  }

  return breadcrumb;
}
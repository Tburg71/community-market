import { describe, expect, it } from "vitest";

import {
  scrubSentryBreadcrumb,
  scrubSentryEvent,
  scrubSensitiveValue,
} from "@/lib/observability/sentry-privacy";

describe("sentry privacy scrubbing", () => {
  it("filters sensitive keys", () => {
    expect(scrubSensitiveValue("phone", "+15551234567")).toBe("[Filtered]");
    expect(scrubSensitiveValue("to", "+15559876543")).toBe("[Filtered]");
    expect(scrubSensitiveValue("body", "hello")).toBe("[Filtered]");
    expect(scrubSensitiveValue("category", "transactional")).toBe("transactional");
  });

  it("redacts E.164 in free-text strings", () => {
    expect(scrubSensitiveValue("message", "call +15551234567 now")).toBe(
      "call [Filtered-phone] now",
    );
  });

  it("scrubs user and request payload on events", () => {
    const event = scrubSentryEvent({
      user: { email: "a@b.com", ip_address: "1.2.3.4", id: "p1" },
      request: {
        headers: { cookie: "secret", authorization: "Bearer x" },
        data: { password: "pw", category: "marketing" },
      },
      extra: { phoneE164: "+15550001111" },
    });
    expect(event.user?.email).toBeUndefined();
    expect(event.request?.headers?.cookie).toBeUndefined();
    expect((event.request?.data as { password: string }).password).toBe(
      "[Filtered]",
    );
    expect((event.extra as { phoneE164: string }).phoneE164).toBe("[Filtered]");
  });

  it("drops SMS-related console breadcrumbs", () => {
    expect(
      scrubSentryBreadcrumb({
        category: "console",
        message: "sms (twilio mock — A2P 10DLC not required locally)",
      }),
    ).toBeNull();
  });
});
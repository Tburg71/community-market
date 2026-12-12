import { afterEach, describe, expect, it } from "vitest";

import { shouldEnforceHttps } from "@/lib/security/middleware-security";

function mockRequest(proto: string | null) {
  return {
    headers: {
      get(name: string) {
        if (name === "x-forwarded-proto") return proto;
        return null;
      },
    },
    nextUrl: new URL("http://example.test/page"),
  };
}

describe("shouldEnforceHttps (T10.3)", () => {
  const originalEnv = process.env.NODE_ENV;

  afterEach(() => {
    process.env.NODE_ENV = originalEnv;
  });

  it("redirects HTTP in production", () => {
    process.env.NODE_ENV = "production";
    expect(shouldEnforceHttps(mockRequest("http") as never)).toBe(true);
    expect(shouldEnforceHttps(mockRequest("https") as never)).toBe(false);
  });

  it("does not redirect in development", () => {
    process.env.NODE_ENV = "development";
    expect(shouldEnforceHttps(mockRequest("http") as never)).toBe(false);
  });
});
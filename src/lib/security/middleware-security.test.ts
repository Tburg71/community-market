import { afterEach, describe, expect, it } from "vitest";

import {
  isLoopbackHostname,
  shouldEnforceHttps,
} from "@/lib/security/middleware-security";

function mockRequest(proto: string | null, hostname = "example.test") {
  return {
    headers: {
      get(name: string) {
        if (name === "x-forwarded-proto") return proto;
        return null;
      },
    },
    nextUrl: new URL(`http://${hostname}/page`),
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

  it("does not redirect loopback in production (Lighthouse / next start)", () => {
    process.env.NODE_ENV = "production";
    expect(
      shouldEnforceHttps(mockRequest("http", "127.0.0.1") as never),
    ).toBe(false);
    expect(isLoopbackHostname("127.0.0.1")).toBe(true);
  });
});
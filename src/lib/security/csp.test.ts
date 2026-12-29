import { describe, expect, it } from "vitest";

import {
  buildApiContentSecurityPolicy,
  buildDocumentContentSecurityPolicy,
} from "@/lib/security/csp";

describe("Content-Security-Policy (T10.3)", () => {
  it("uses nonce and strict-dynamic for production scripts", () => {
    const policy = buildDocumentContentSecurityPolicy({
      nonce: "abc123",
      isDev: false,
    });
    expect(policy).toContain("script-src 'self' 'nonce-abc123' 'strict-dynamic'");
    expect(policy).not.toContain("unsafe-inline");
    expect(policy).not.toContain("unsafe-eval");
    expect(policy).toContain("upgrade-insecure-requests");
  });

  it("allows unsafe-eval in development only", () => {
    const policy = buildDocumentContentSecurityPolicy({
      nonce: "dev-nonce",
      isDev: true,
    });
    expect(policy).toContain("'unsafe-eval'");
  });

  it("locks down API responses", () => {
    expect(buildApiContentSecurityPolicy()).toBe(
      "default-src 'none'; frame-ancestors 'none'",
    );
  });
});
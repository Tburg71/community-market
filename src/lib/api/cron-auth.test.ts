import { afterEach, describe, expect, it, vi } from "vitest";

import { isCronAuthorized } from "@/lib/api/cron-auth";

describe("isCronAuthorized", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    delete process.env.CRON_SECRET;
  });

  it("requires bearer secret in production", () => {
    vi.stubEnv("NODE_ENV", "production");
    const req = new Request("http://localhost/api/cron/test");
    expect(isCronAuthorized(req)).toBe(false);
    vi.stubEnv("CRON_SECRET", "s3cret");
    expect(
      isCronAuthorized(
        new Request("http://localhost/api/cron/test", {
          headers: { authorization: "Bearer s3cret" },
        }),
      ),
    ).toBe(true);
  });

  it("allows open access in local dev without secret", () => {
    vi.stubEnv("NODE_ENV", "development");
    const req = new Request("http://localhost/api/cron/test");
    expect(isCronAuthorized(req)).toBe(true);
  });

  it("rejects requests in production when CRON_SECRET is unset", () => {
    vi.stubEnv("NODE_ENV", "production");
    delete process.env.CRON_SECRET;
    const req = new Request("http://localhost/api/cron/test", {
      headers: { authorization: "Bearer anything" },
    });
    expect(isCronAuthorized(req)).toBe(false);
  });

  it("rejects wrong bearer when secret is configured", () => {
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("CRON_SECRET", "expected");
    const req = new Request("http://localhost/api/cron/test", {
      headers: { authorization: "Bearer wrong" },
    });
    expect(isCronAuthorized(req)).toBe(false);
  });

  it("requires secret when VERCEL_ENV is production", () => {
    vi.stubEnv("NODE_ENV", "development");
    vi.stubEnv("VERCEL_ENV", "production");
    delete process.env.CRON_SECRET;
    const req = new Request("http://localhost/api/cron/test");
    expect(isCronAuthorized(req)).toBe(false);
  });
});
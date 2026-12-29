import { afterEach, describe, expect, it, vi } from "vitest";

import { isHealthProbeAuthorized } from "@/lib/api/health-probe-auth";

describe("isHealthProbeAuthorized", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    delete process.env.HEALTH_PROBE_SECRET;
  });

  it("fails closed in production without a probe secret", () => {
    vi.stubEnv("NODE_ENV", "production");
    const req = new Request("http://localhost/api/health");
    expect(isHealthProbeAuthorized(req)).toBe(false);
  });

  it("requires bearer secret in production when HEALTH_PROBE_SECRET is set", () => {
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("HEALTH_PROBE_SECRET", "probe-secret");
    expect(isHealthProbeAuthorized(new Request("http://localhost/api/health"))).toBe(
      false,
    );
    expect(
      isHealthProbeAuthorized(
        new Request("http://localhost/api/health", {
          headers: { authorization: "Bearer probe-secret" },
        }),
      ),
    ).toBe(true);
  });

  it("allows open access in local dev without secret", () => {
    vi.stubEnv("NODE_ENV", "development");
    expect(
      isHealthProbeAuthorized(new Request("http://localhost/api/health")),
    ).toBe(true);
  });
});
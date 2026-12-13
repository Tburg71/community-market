import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/db", () => ({
  prisma: {
    $queryRaw: vi.fn(),
  },
}));

import { prisma } from "@/lib/db";

import { GET } from "@/app/api/health/route";

describe("GET /api/health", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    delete process.env.HEALTH_PROBE_SECRET;
    vi.mocked(prisma.$queryRaw).mockReset();
  });

  it("returns 401 in production without probe authorization", async () => {
    vi.stubEnv("NODE_ENV", "production");
    const res = await GET(new Request("http://localhost/api/health"));
    expect(res.status).toBe(401);
    expect(vi.mocked(prisma.$queryRaw)).not.toHaveBeenCalled();
  });

  it("returns ok when authorized and database is reachable", async () => {
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("HEALTH_PROBE_SECRET", "probe");
    vi.mocked(prisma.$queryRaw).mockResolvedValue([{ "?column?": 1 }] as never);

    const res = await GET(
      new Request("http://localhost/api/health", {
        headers: { authorization: "Bearer probe" },
      }),
    );
    expect(res.status).toBe(200);
    await expect(res.json()).resolves.toEqual({
      status: "ok",
      database: "connected",
    });
  });
});
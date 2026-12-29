import { afterEach, describe, expect, it, vi } from "vitest";

const { cleanupOrphanedMediaUploads } = vi.hoisted(() => ({
  cleanupOrphanedMediaUploads: vi.fn(),
}));

vi.mock("@/lib/media/orphan-cleanup", () => ({
  cleanupOrphanedMediaUploads,
}));

vi.mock("@/lib/api/cron-route", () => ({
  runCronRoute: vi.fn(async (_name: string, fn: () => unknown) => {
    await fn();
    return new Response(JSON.stringify({ ok: true }), { status: 200 });
  }),
}));

import { POST } from "./route";

describe("POST /api/cron/media-orphan-cleanup", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    delete process.env.CRON_SECRET;
    cleanupOrphanedMediaUploads.mockReset();
  });

  it("returns 401 without cron authorization in production", async () => {
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("CRON_SECRET", "cron-s3cret");

    const response = await POST(
      new Request("http://localhost/api/cron/media-orphan-cleanup", {
        method: "POST",
      }),
    );

    expect(response.status).toBe(401);
    expect(cleanupOrphanedMediaUploads).not.toHaveBeenCalled();
  });

  it("runs cleanup when bearer matches CRON_SECRET", async () => {
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("CRON_SECRET", "cron-s3cret");
    cleanupOrphanedMediaUploads.mockResolvedValue({ deleted: 0 });

    const response = await POST(
      new Request("http://localhost/api/cron/media-orphan-cleanup", {
        method: "POST",
        headers: { authorization: "Bearer cron-s3cret" },
      }),
    );

    expect(response.status).toBe(200);
    expect(cleanupOrphanedMediaUploads).toHaveBeenCalled();
  });
});
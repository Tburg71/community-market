import crypto from "node:crypto";

import { afterEach, describe, expect, it, vi } from "vitest";

const { finalizeVideoUpload } = vi.hoisted(() => ({
  finalizeVideoUpload: vi.fn(),
}));

vi.mock("@/lib/media/finalize-video-upload", () => ({
  finalizeVideoUpload,
}));

vi.mock("@/lib/db", () => ({
  prisma: {
    mediaUpload: { findFirst: vi.fn() },
  },
}));

import { POST } from "./route";

function signMuxBody(secret: string, rawBody: string, timestamp: number): string {
  const payload = `${timestamp}.${rawBody}`;
  const sig = crypto.createHmac("sha256", secret).update(payload).digest("hex");
  return `t=${timestamp},v1=${sig}`;
}

describe("POST /api/media/webhooks/mux (post-#93 signature)", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    finalizeVideoUpload.mockReset();
  });

  it("rejects requests with missing or invalid signatures when secret is set", async () => {
    vi.stubEnv("MUX_WEBHOOK_SIGNING_SECRET", "whsec-test");
    vi.stubEnv("NODE_ENV", "development");
    const body = JSON.stringify({ type: "video.asset.ready", data: { id: "a1" } });

    const missing = await POST(
      new Request("http://localhost/api/media/webhooks/mux", {
        method: "POST",
        body,
      }),
    );
    expect(missing.status).toBe(401);
    expect(finalizeVideoUpload).not.toHaveBeenCalled();

    const invalid = await POST(
      new Request("http://localhost/api/media/webhooks/mux", {
        method: "POST",
        headers: { "mux-signature": "t=1,v1=deadbeef" },
        body,
      }),
    );
    expect(invalid.status).toBe(401);
    expect(finalizeVideoUpload).not.toHaveBeenCalled();
  });

  it("accepts a valid signature and does not treat the handler as unsigned", async () => {
    vi.stubEnv("MUX_WEBHOOK_SIGNING_SECRET", "whsec-test");
    vi.stubEnv("NODE_ENV", "development");
    const body = JSON.stringify({ type: "ping" });
    const ts = Math.floor(Date.now() / 1000);
    const header = signMuxBody("whsec-test", body, ts);

    const response = await POST(
      new Request("http://localhost/api/media/webhooks/mux", {
        method: "POST",
        headers: { "mux-signature": header },
        body,
      }),
    );

    expect(response.status).toBe(200);
    expect(finalizeVideoUpload).not.toHaveBeenCalled();
  });
});
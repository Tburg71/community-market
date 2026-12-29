import crypto from "node:crypto";

import { afterEach, describe, expect, it, vi } from "vitest";

import { verifyMuxWebhookSignature } from "@/lib/media/mux-webhook";

function signMuxBody(secret: string, rawBody: string, timestamp: number): string {
  const payload = `${timestamp}.${rawBody}`;
  const sig = crypto.createHmac("sha256", secret).update(payload).digest("hex");
  return `t=${timestamp},v1=${sig}`;
}

describe("verifyMuxWebhookSignature", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("accepts a valid signature", () => {
    vi.stubEnv("MUX_WEBHOOK_SIGNING_SECRET", "test-secret");
    vi.stubEnv("NODE_ENV", "development");
    const body = JSON.stringify({ type: "video.asset.ready" });
    const ts = Math.floor(Date.now() / 1000);
    const header = signMuxBody("test-secret", body, ts);
    const result = verifyMuxWebhookSignature(body, header);
    expect(result.ok).toBe(true);
  });

  it("rejects invalid signatures when secret is set", () => {
    vi.stubEnv("MUX_WEBHOOK_SIGNING_SECRET", "test-secret");
    vi.stubEnv("NODE_ENV", "development");
    const body = "{}";
    const result = verifyMuxWebhookSignature(body, "t=1,v1=deadbeef");
    expect(result.ok).toBe(false);
  });

  it("requires secret in production when Mux is configured", () => {
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("VERCEL_ENV", "production");
    vi.stubEnv("MUX_TOKEN_ID", "id");
    vi.stubEnv("MUX_TOKEN_SECRET", "secret");
    delete process.env.MUX_WEBHOOK_SIGNING_SECRET;
    const result = verifyMuxWebhookSignature("{}", null);
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.status).toBe(500);
    }
  });
});
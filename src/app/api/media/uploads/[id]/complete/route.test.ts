import { afterEach, describe, expect, it, vi } from "vitest";

const { findFirst, findUnique, finalizeVideoUpload } = vi.hoisted(() => ({
  findFirst: vi.fn(),
  findUnique: vi.fn(),
  finalizeVideoUpload: vi.fn(),
}));

vi.mock("@/lib/db", () => ({
  prisma: {
    mediaUpload: {
      findFirst,
      findUnique,
    },
  },
}));

vi.mock("@/lib/api/session-auth", () => ({
  requireSession: vi.fn(),
}));

vi.mock("@/lib/api/producer-auth", () => ({
  requireProducerAccess: vi.fn(),
}));

vi.mock("@/lib/media/finalize-video-upload", () => ({
  finalizeVideoUpload,
}));

vi.mock("@/lib/media/process-image-upload", () => ({
  processReadyImageUpload: vi.fn(),
}));

vi.mock("@/lib/media/process-qr-upload", () => ({
  processReadyQrUpload: vi.fn(),
}));

import { requireProducerAccess } from "@/lib/api/producer-auth";
import { requireSession } from "@/lib/api/session-auth";

import { POST } from "./route";

describe("POST /api/media/uploads/[id]/complete (post-#93 video trust)", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    findFirst.mockReset();
    findUnique.mockReset();
    finalizeVideoUpload.mockReset();
    vi.mocked(requireSession).mockReset();
    vi.mocked(requireProducerAccess).mockReset();
  });

  it("does not pass client video metadata in production when Mux is configured", async () => {
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("MUX_TOKEN_ID", "mux-id");
    vi.stubEnv("MUX_TOKEN_SECRET", "mux-secret");

    vi.mocked(requireSession).mockResolvedValue({ ok: true, userId: "p1" });
    vi.mocked(requireProducerAccess).mockResolvedValue({ ok: true, userId: "p1" });

    findFirst.mockResolvedValue({
      id: "up1",
      personId: "p1",
      kind: "video",
      status: "pending",
    });
    finalizeVideoUpload.mockResolvedValue({ ok: true });
    findUnique.mockResolvedValue({ id: "up1", status: "ready" });

    const response = await POST(
      new Request("http://localhost/api/media/uploads/up1/complete", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          durationSeconds: 5,
          assetId: "fake-asset",
          playbackId: "fake-playback",
        }),
      }),
      { params: Promise.resolve({ id: "up1" }) },
    );

    expect(response.status).toBe(200);
    expect(finalizeVideoUpload).toHaveBeenCalledWith("up1", "p1", undefined);
  });

  it("allows client video metadata in local dev without Mux", async () => {
    vi.stubEnv("NODE_ENV", "development");
    delete process.env.MUX_TOKEN_ID;
    delete process.env.MUX_TOKEN_SECRET;

    vi.mocked(requireSession).mockResolvedValue({ ok: true, userId: "p1" });
    vi.mocked(requireProducerAccess).mockResolvedValue({ ok: true, userId: "p1" });

    findFirst.mockResolvedValue({
      id: "up1",
      personId: "p1",
      kind: "video",
      status: "pending",
    });
    finalizeVideoUpload.mockResolvedValue({ ok: true });
    findUnique.mockResolvedValue({ id: "up1", status: "ready" });

    const clientMeta = {
      durationSeconds: 12,
      assetId: "dev-asset",
      playbackId: "dev-playback",
    };

    await POST(
      new Request("http://localhost/api/media/uploads/up1/complete", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(clientMeta),
      }),
      { params: Promise.resolve({ id: "up1" }) },
    );

    expect(finalizeVideoUpload).toHaveBeenCalledWith("up1", "p1", clientMeta);
  });
});
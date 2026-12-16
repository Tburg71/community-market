import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/auth", () => ({
  auth: vi.fn(),
}));

vi.mock("@/lib/media/object-storage", () => ({
  readObject: vi.fn(),
  MediaObjectKeyError: class MediaObjectKeyError extends Error {},
}));

vi.mock("@/lib/media/storage-config", () => ({
  getMediaStorageMode: vi.fn(() => "r2" as const),
}));

import { auth } from "@/lib/auth";
import { readObject } from "@/lib/media/object-storage";

import { GET } from "./route";

describe("GET /api/media/files (post-#93 auth)", () => {
  afterEach(() => {
    vi.mocked(auth).mockReset();
    vi.mocked(readObject).mockReset();
  });

  it("denies payment-qr keys without an authenticated session", async () => {
    vi.mocked(auth).mockResolvedValue(null);

    const response = await GET(new Request("http://localhost/api/media/files/x"), {
      params: Promise.resolve({
        key: ["payment-qr", "producer-1", "upload-1", "qr.webp"],
      }),
    });

    expect(response.status).toBe(403);
    const body = (await response.json()) as { error: string };
    expect(body.error).toBe("Forbidden");
    expect(readObject).not.toHaveBeenCalled();
  });

  it("returns 403 for pending uploads without a session", async () => {
    vi.mocked(auth).mockResolvedValue(null);

    const response = await GET(new Request("http://localhost/api/media/files/x"), {
      params: Promise.resolve({
        key: ["uploads", "member-1", "up-1", "source.webp"],
      }),
    });

    expect(response.status).toBe(403);
    expect(readObject).not.toHaveBeenCalled();
  });

  it("denies problem report screenshots without owner or admin session", async () => {
    vi.mocked(auth).mockResolvedValue({
      user: { id: "other-member", roles: ["member"] },
    } as Awaited<ReturnType<typeof auth>>);

    const response = await GET(new Request("http://localhost/api/media/files/x"), {
      params: Promise.resolve({
        key: ["problem-reports", "member-1", "up-1", "hero.webp"],
      }),
    });

    expect(response.status).toBe(403);
    expect(readObject).not.toHaveBeenCalled();
  });

  it("allows admin to read problem report screenshots", async () => {
    vi.mocked(auth).mockResolvedValue({
      user: { id: "admin-1", roles: ["admin"] },
    } as Awaited<ReturnType<typeof auth>>);
    vi.mocked(readObject).mockResolvedValue(Buffer.from("img"));

    const response = await GET(new Request("http://localhost/api/media/files/x"), {
      params: Promise.resolve({
        key: ["problem-reports", "member-1", "up-1", "hero.webp"],
      }),
    });

    expect(response.status).toBe(200);
    expect(readObject).toHaveBeenCalledWith(
      "problem-reports/member-1/up-1/hero.webp",
    );
  });

  it("allows unauthenticated access to product catalog images", async () => {
    vi.mocked(auth).mockResolvedValue(null);
    vi.mocked(readObject).mockResolvedValue(Buffer.from("img"));

    const response = await GET(new Request("http://localhost/api/media/files/x"), {
      params: Promise.resolve({
        key: ["products", "p1", "u1", "hero.webp"],
      }),
    });

    expect(response.status).toBe(200);
    expect(readObject).toHaveBeenCalledWith("products/p1/u1/hero.webp");
  });
});
import { beforeEach, describe, expect, it, vi } from "vitest";

const auth = vi.fn();

vi.mock("@/lib/auth", () => ({
  auth: () => auth(),
}));

vi.mock("@/lib/media/storage-config", () => ({
  getMediaStorageMode: () => "local",
}));

vi.mock("@/lib/media/local-path-jail", async (importOriginal) => {
  const actual =
    await importOriginal<typeof import("@/lib/media/local-path-jail")>();
  return {
    ...actual,
    resolveMediaLocalPath: vi.fn(),
  };
});

vi.mock("node:fs/promises", () => ({
  default: { readFile: vi.fn() },
}));

import { GET } from "./route";

describe("GET /api/media/files", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("denies payment-qr keys without an authenticated session", async () => {
    auth.mockResolvedValue(null);

    const response = await GET(new Request("http://localhost/api/media/files/x"), {
      params: Promise.resolve({
        key: ["payment-qr", "producer-1", "upload-1", "qr.webp"],
      }),
    });

    expect(response.status).toBe(403);
    const body = (await response.json()) as { error: string };
    expect(body.error).toBe("Forbidden");
  });
});
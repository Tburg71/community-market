import path from "node:path";

import { afterEach, describe, expect, it, vi } from "vitest";

import {
  assertSafeMediaObjectKey,
  resolveMediaLocalPath,
} from "@/lib/media/local-path-jail";

describe("local media path jail", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("resolves keys inside the media root", () => {
    vi.stubEnv("LOCAL_MEDIA_DIR", "/tmp/test-media-root");
    const resolved = resolveMediaLocalPath("products/p1/u1/hero.webp");
    expect(resolved).toBe(
      path.resolve("/tmp/test-media-root", "products/p1/u1/hero.webp"),
    );
  });

  it("rejects traversal keys", () => {
    vi.stubEnv("LOCAL_MEDIA_DIR", "/tmp/test-media-root");
    expect(() => assertSafeMediaObjectKey("products/../secret")).toThrow();
    expect(() => resolveMediaLocalPath("../../../etc/passwd")).toThrow();
  });
});
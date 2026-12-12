import { describe, expect, it } from "vitest";

import {
  extractObjectKeyFromPublicUrl,
  mediaDeliveryUrl,
  objectKeyToDeliveryPath,
} from "@/lib/media/object-storage";

describe("object storage delivery URLs (T10.3)", () => {
  it("serves R2 objects only through the app proxy path", () => {
    const path = objectKeyToDeliveryPath("products/p1/u1/hero.webp");
    expect(path).toBe("/api/media/files/products/p1/u1/hero.webp");
    expect(path).not.toContain("r2.cloudflarestorage.com");
  });

  it("rewrites legacy public R2 URLs to the proxy", () => {
    const legacy =
      "https://media.account123.r2.cloudflarestorage.com/products/a/b.webp";
    const key = extractObjectKeyFromPublicUrl(legacy);
    expect(key).toBe("products/a/b.webp");
    expect(mediaDeliveryUrl(legacy)).toBe(
      "/api/media/files/products/a/b.webp",
    );
  });

  it("passes through non-storage URLs (Mux asset ids)", () => {
    expect(mediaDeliveryUrl("mux-asset-id")).toBe("mux-asset-id");
  });
});
import { describe, expect, it } from "vitest";

import {
  isPrecachePath,
  isStaticBuildAsset,
  PRECACHE_PATHS,
  shouldNeverCache,
  shouldUseOfflineShellForDocumentNavigate,
} from "./cache-policy";

describe("PWA cache policy", () => {
  it("never caches API or auth routes", () => {
    expect(shouldNeverCache("/api/orders")).toBe(true);
    expect(shouldNeverCache("/api/member/browse")).toBe(true);
    expect(shouldNeverCache("/auth/signin")).toBe(true);
    expect(shouldNeverCache("/browse")).toBe(false);
  });

  it("identifies static build assets only under _next/static", () => {
    expect(isStaticBuildAsset("/_next/static/chunks/foo.js")).toBe(true);
    expect(isStaticBuildAsset("/_next/image?url=foo")).toBe(false);
    expect(isStaticBuildAsset("/offline.html")).toBe(false);
  });

  it("lists shell resources for precache", () => {
    for (const path of PRECACHE_PATHS) {
      expect(isPrecachePath(path)).toBe(true);
    }
    expect(isPrecachePath("/")).toBe(false);
  });

  it("uses offline shell only when offline or fetch failed (not for HTTP 4xx/5xx)", () => {
    expect(shouldUseOfflineShellForDocumentNavigate(false, false)).toBe(true);
    expect(shouldUseOfflineShellForDocumentNavigate(true, true)).toBe(true);
    expect(shouldUseOfflineShellForDocumentNavigate(true, false)).toBe(false);
  });
});
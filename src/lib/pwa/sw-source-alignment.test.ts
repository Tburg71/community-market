import { readFileSync } from "node:fs";
import path from "node:path";

import { describe, expect, it } from "vitest";

import { NEVER_CACHE_PREFIXES, PRECACHE_PATHS } from "./cache-policy";

describe("public/sw.js alignment", () => {
  const swSource = readFileSync(
    path.join(process.cwd(), "public/sw.js"),
    "utf8",
  );

  it("includes never-cache and precache paths from cache-policy", () => {
    for (const prefix of NEVER_CACHE_PREFIXES) {
      expect(swSource).toContain(`"${prefix}"`);
    }
    for (const precachePath of PRECACHE_PATHS) {
      expect(swSource).toContain(`"${precachePath}"`);
    }
    expect(swSource).toContain("isDocumentRequest");
    expect(swSource).toContain("networkNavigateWithOfflineFallback");
    expect(swSource).toContain("shouldUseOfflineShellForDocumentNavigate");
    expect(swSource).toContain("self.navigator.onLine");
    expect(swSource).not.toMatch(/cache\.put\([^)]*navigate/);
    expect(swSource).toMatch(
      /fetch\(request\);\s*\n\s*return response;/,
    );
  });
});
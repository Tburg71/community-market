import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

describe("public legal routes (T10.5)", () => {
  it("exposes terms and privacy pages with placeholder review banner", () => {
    const root = join(process.cwd(), "src", "app");
    for (const segment of ["terms", "privacy"] as const) {
      const source = readFileSync(join(root, segment, "page.tsx"), "utf8");
      expect(source).toContain("Placeholder — not for production use");
      expect(source).toContain("legal review");
    }
  });
});
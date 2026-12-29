import { describe, expect, it } from "vitest";

import { safeRelativeRedirectPath } from "@/lib/security/safe-redirect";

describe("safeRelativeRedirectPath", () => {
  it("allows same-site relative paths", () => {
    expect(safeRelativeRedirectPath("/admin", "/")).toBe("/admin");
    expect(safeRelativeRedirectPath("/admin/users", "/")).toBe("/admin/users");
  });

  it("rejects open redirects", () => {
    expect(safeRelativeRedirectPath("https://evil.example", "/")).toBe("/");
    expect(safeRelativeRedirectPath("//evil.example", "/")).toBe("/");
    expect(safeRelativeRedirectPath("/\\evil", "/")).toBe("/");
    expect(safeRelativeRedirectPath("admin", "/")).toBe("/");
  });
});
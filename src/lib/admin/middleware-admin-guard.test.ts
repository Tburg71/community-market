import { describe, expect, it } from "vitest";

import { hasAdminAccess } from "@/lib/roles";

/** Documents UC-A-01 / middleware expectations without invoking Next middleware. */
describe("admin route access rules (UC-SC-83, UC-SC-95)", () => {
  it("grants admin routes to admin and founder roles", () => {
    expect(hasAdminAccess(["member", "admin"])).toBe(true);
    expect(hasAdminAccess(["founder"])).toBe(true);
  });

  it("returns 403 semantics for members and producers without admin role", () => {
    expect(hasAdminAccess(["member"])).toBe(false);
    expect(hasAdminAccess(["member", "producer"])).toBe(false);
    expect(hasAdminAccess(undefined)).toBe(false);
  });
});
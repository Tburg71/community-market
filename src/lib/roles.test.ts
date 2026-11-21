import { describe, expect, it } from "vitest";

import { hasAdminAccess } from "./roles";

describe("hasAdminAccess", () => {
  it("allows admin and founder", () => {
    expect(hasAdminAccess(["member", "admin"])).toBe(true);
    expect(hasAdminAccess(["founder"])).toBe(true);
  });

  it("denies members only", () => {
    expect(hasAdminAccess(["member"])).toBe(false);
    expect(hasAdminAccess(undefined)).toBe(false);
  });
});
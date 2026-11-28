import { describe, expect, it } from "vitest";

import { hasAdminAccess, hasProducerAccess } from "./roles";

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

describe("hasProducerAccess", () => {
  it("allows producers only", () => {
    expect(hasProducerAccess(["producer"])).toBe(true);
    expect(hasProducerAccess(["member", "producer"])).toBe(true);
  });

  it("denies members and admins without producer role", () => {
    expect(hasProducerAccess(["member"])).toBe(false);
    expect(hasProducerAccess(["admin", "founder"])).toBe(false);
    expect(hasProducerAccess(undefined)).toBe(false);
  });
});
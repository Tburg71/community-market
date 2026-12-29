import { describe, expect, it } from "vitest";

import { validateAdminReason } from "./validate";

describe("validateAdminReason", () => {
  it("rejects empty and whitespace-only reason", () => {
    expect(validateAdminReason("")).toBe("Reason must be at least 3 characters");
    expect(validateAdminReason("  ")).toBe("Reason must be at least 3 characters");
  });

  it("rejects reason shorter than 3 characters", () => {
    expect(validateAdminReason("ab")).toBe("Reason must be at least 3 characters");
  });

  it("accepts valid reason", () => {
    expect(validateAdminReason("Launch tuning")).toBeNull();
  });

  it("rejects reason over max length", () => {
    expect(validateAdminReason("x".repeat(2001))).toMatch(/at most 2000/);
  });
});
import { describe, expect, it } from "vitest";

import { parseCreateSkillWantedBody } from "./validation";

describe("parseCreateSkillWantedBody", () => {
  it("rejects description over 300 chars (UC-SC-72)", () => {
    const parsed = parseCreateSkillWantedBody({
      skill: "Farm labor",
      description: "x".repeat(301),
    });
    expect(parsed.ok).toBe(false);
  });

  it("requires skill", () => {
    const parsed = parseCreateSkillWantedBody({
      skill: "   ",
      description: null,
    });
    expect(parsed.ok).toBe(false);
  });
});
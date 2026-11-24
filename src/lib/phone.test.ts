import { describe, expect, it } from "vitest";

import { toE164UsPhone } from "./phone";

describe("toE164UsPhone", () => {
  it("normalizes 10-digit US numbers", () => {
    expect(toE164UsPhone("(555) 555-0100")).toBe("+15555550100");
  });
});
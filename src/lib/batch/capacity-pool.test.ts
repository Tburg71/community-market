import { describe, expect, it } from "vitest";

import { deriveSharedGroupCloseAt } from "./capacity-pool";

describe("deriveSharedGroupCloseAt", () => {
  it("uses the earliest close time across rows", () => {
    const early = new Date("2026-12-01T10:00:00.000Z");
    const late = new Date("2026-12-03T10:00:00.000Z");
    expect(deriveSharedGroupCloseAt([late, early]).getTime()).toBe(
      early.getTime(),
    );
  });
});
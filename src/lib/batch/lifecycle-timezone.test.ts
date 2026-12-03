import { describe, expect, it } from "vitest";

import { zonedDateTimeToUtc } from "./batch-schedule";
import { isBatchOpenDue } from "./transitions";

describe("batch open boundary in producer timezone", () => {
  it("opens when wall-clock open time is reached (Illinois)", () => {
    const openAt = zonedDateTimeToUtc(2026, 6, 15, 8, 0, "America/Chicago");
    const justBefore = new Date(openAt.getTime() - 1);
    const atOpen = new Date(openAt.getTime());

    expect(isBatchOpenDue(openAt, justBefore)).toBe(false);
    expect(isBatchOpenDue(openAt, atOpen)).toBe(true);
  });
});
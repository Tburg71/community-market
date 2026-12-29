import { describe, expect, it } from "vitest";

import { formatAgeInDays, pluralCount } from "./format-age";

describe("formatAgeInDays", () => {
  it("formats day boundaries", () => {
    const now = new Date("2026-06-10T12:00:00.000Z");
    expect(formatAgeInDays(new Date("2026-06-10T08:00:00.000Z"), now)).toBe(
      "today",
    );
    expect(formatAgeInDays(new Date("2026-06-09T12:00:00.000Z"), now)).toBe(
      "1 day ago",
    );
    expect(formatAgeInDays(new Date("2026-06-07T12:00:00.000Z"), now)).toBe(
      "3 days ago",
    );
  });
});

describe("pluralCount", () => {
  it("uses singular and plural forms", () => {
    expect(pluralCount(1, "producer request")).toBe("1 producer request");
    expect(pluralCount(3, "producer request")).toBe("3 producer requests");
  });
});
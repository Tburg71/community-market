import { describe, expect, it } from "vitest";

import {
  adminListNextPageCursor,
  adminListTakeForPage,
  normalizeAdminListLimit,
  parseAdminListPageCursor,
} from "./pagination";

describe("parseAdminListPageCursor", () => {
  it("defaults to zero", () => {
    expect(parseAdminListPageCursor(undefined)).toBe(0);
    expect(parseAdminListPageCursor("")).toBe(0);
    expect(parseAdminListPageCursor("nope")).toBe(0);
    expect(parseAdminListPageCursor("-1")).toBe(0);
  });

  it("parses non-negative integers", () => {
    expect(parseAdminListPageCursor("0")).toBe(0);
    expect(parseAdminListPageCursor("2")).toBe(2);
  });
});

describe("normalizeAdminListLimit", () => {
  it("clamps to admin list bounds", () => {
    expect(normalizeAdminListLimit(undefined)).toBe(25);
    expect(normalizeAdminListLimit(1)).toBe(1);
    expect(normalizeAdminListLimit(100)).toBe(50);
    expect(normalizeAdminListLimit(0)).toBe(1);
  });
});

describe("adminListTakeForPage", () => {
  it("grows linearly with page index", () => {
    expect(adminListTakeForPage(0, 25)).toBe(25);
    expect(adminListTakeForPage(1, 25)).toBe(50);
    expect(adminListTakeForPage(2, 10)).toBe(30);
  });
});

describe("adminListNextPageCursor", () => {
  it("returns next page index when more rows exist", () => {
    expect(adminListNextPageCursor(0, true)).toBe("1");
    expect(adminListNextPageCursor(3, true)).toBe("4");
    expect(adminListNextPageCursor(1, false)).toBeNull();
  });
});
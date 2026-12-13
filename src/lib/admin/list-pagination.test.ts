import { describe, expect, it } from "vitest";

import {
  adminListCountHint,
  clampAdminListLimit,
  nextCursorFromPage,
} from "@/lib/admin/list-pagination";

describe("clampAdminListLimit", () => {
  it("uses default when limit is omitted", () => {
    expect(clampAdminListLimit(undefined, 50, 100)).toBe(50);
  });

  it("clamps to max and min", () => {
    expect(clampAdminListLimit(200, 50, 100)).toBe(100);
    expect(clampAdminListLimit(0, 50, 100)).toBe(1);
  });
});

describe("nextCursorFromPage", () => {
  it("returns last id when page is full", () => {
    expect(
      nextCursorFromPage(
        [
          { id: "a" },
          { id: "b" },
        ],
        2,
      ),
    ).toBe("b");
  });

  it("returns null when page is short", () => {
    expect(nextCursorFromPage([{ id: "a" }], 2)).toBeNull();
  });
});

describe("adminListCountHint", () => {
  it("shows partial count when truncated", () => {
    expect(adminListCountHint(50, 120, "order")).toBe(
      "Showing 50 of 120 orders",
    );
  });

  it("shows full count when everything is loaded", () => {
    expect(adminListCountHint(3, 3, "batch", "batches")).toBe(
      "Showing 3 batches",
    );
  });
});
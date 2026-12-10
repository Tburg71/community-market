import { describe, expect, it } from "vitest";

import { memberStickyCtaContentPadding } from "@/components/layout/member-sticky-cta-bar";

describe("memberStickyCtaContentPadding", () => {
  it("includes nav, sticky stack, and safe-area", () => {
    expect(memberStickyCtaContentPadding(false)).toBe(
      "pb-[calc(4rem+4.5rem+0rem+env(safe-area-inset-bottom,0px))]",
    );
  });

  it("adds alert stack height when an error is visible", () => {
    expect(memberStickyCtaContentPadding(true)).toBe(
      "pb-[calc(4rem+4.5rem+3.5rem+env(safe-area-inset-bottom,0px))]",
    );
  });

  it("supports custom sticky stack heights", () => {
    expect(
      memberStickyCtaContentPadding(true, { stickyStackRem: 11.25 }),
    ).toBe("pb-[calc(4rem+11.25rem+3.5rem+env(safe-area-inset-bottom,0px))]");
  });
});
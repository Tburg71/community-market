import { describe, expect, it, vi } from "vitest";

import {
  memberStickyCtaContentPadding,
  scrollSubmitErrorIntoView,
} from "@/components/layout/member-sticky-cta-bar";

describe("memberStickyCtaContentPadding", () => {
  it("includes nav, sticky stack, and safe-area", () => {
    expect(memberStickyCtaContentPadding(false)).toBe(
      "pb-[calc(4rem+4.5rem+0rem+env(safe-area-inset-bottom,0px))]",
    );
  });

  it("adds alert stack height when sticky bar shows an extra alert row", () => {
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

describe("scrollSubmitErrorIntoView", () => {
  it("scrolls the element with block start when present", () => {
    const scrollIntoView = vi.fn();
    const element = { scrollIntoView } as unknown as HTMLElement;
    scrollSubmitErrorIntoView(element);
    expect(scrollIntoView).toHaveBeenCalledWith({
      block: "start",
      behavior: "smooth",
    });
  });

  it("no-ops when element is null", () => {
    expect(() => scrollSubmitErrorIntoView(null)).not.toThrow();
  });
});
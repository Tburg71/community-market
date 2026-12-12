import { cleanup, render, screen } from "@testing-library/react";
import { describe, expect, it, vi, afterEach } from "vitest";

import {
  MemberStickyCtaBar,
  memberStickyCtaContentPadding,
  memberStickyCtaContentPaddingStyle,
  memberStickyCtaStackHeightRem,
  scrollSubmitErrorIntoView,
} from "@/components/layout/member-sticky-cta-bar";

afterEach(() => {
  cleanup();
});

describe("memberStickyCtaStackHeightRem", () => {
  it("matches single primary button stack (4.5rem)", () => {
    expect(memberStickyCtaStackHeightRem([3])).toBe(4.5);
  });

  it("accounts for gaps and banner rows on product detail stacks", () => {
    expect(memberStickyCtaStackHeightRem([3, 3])).toBe(8);
    expect(
      memberStickyCtaStackHeightRem([3, 3], { bannerRem: 1.75 }),
    ).toBe(9.75);
  });
});

describe("memberStickyCtaContentPaddingStyle", () => {
  it("includes nav, sticky stack, and safe-area for multi-row product detail", () => {
    expect(
      memberStickyCtaContentPaddingStyle(false, { stickyStackRem: 8 }),
    ).toEqual({
      paddingBottom:
        "calc(4rem + 8rem + 0rem + env(safe-area-inset-bottom, 0px))",
    });
  });

  it("matches default checkout stack", () => {
    expect(memberStickyCtaContentPaddingStyle(false)).toEqual({
      paddingBottom:
        "calc(4rem + 4.5rem + 0rem + env(safe-area-inset-bottom, 0px))",
    });
  });

  it("adds alert stack height when sticky bar shows an extra alert row", () => {
    expect(memberStickyCtaContentPaddingStyle(true)).toEqual({
      paddingBottom:
        "calc(4rem + 4.5rem + 3.5rem + env(safe-area-inset-bottom, 0px))",
    });
  });

  it("supports producer order detail sticky stack without alert", () => {
    expect(
      memberStickyCtaContentPaddingStyle(false, { stickyStackRem: 11.25 }),
    ).toEqual({
      paddingBottom:
        "calc(4rem + 11.25rem + 0rem + env(safe-area-inset-bottom, 0px))",
    });
  });

  it("supports pickup location form stack without bottom nav", () => {
    expect(
      memberStickyCtaContentPaddingStyle(false, {
        navRem: 0,
        stickyStackRem: 7,
      }),
    ).toEqual({
      paddingBottom:
        "calc(0rem + 7rem + 0rem + env(safe-area-inset-bottom, 0px))",
    });
  });
});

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

describe("MemberStickyCtaBar", () => {
  it("renders submit error above CTA inside the fixed stack", () => {
    render(
      <MemberStickyCtaBar error="Could not place order.">
        <button type="button">Place order</button>
      </MemberStickyCtaBar>,
    );
    const alert = screen.getByRole("alert");
    expect(alert).toHaveTextContent("Could not place order.");
    expect(alert.className).toContain("bg-danger/10");
    const stack = alert.parentElement;
    expect(stack?.className).toContain("z-[45]");
    expect(stack?.className).toContain("bottom-16");
    expect(stack?.querySelector("button")).toHaveTextContent("Place order");
  });

  it("omits error row when error is not set", () => {
    render(
      <MemberStickyCtaBar>
        <button type="button">Place order</button>
      </MemberStickyCtaBar>,
    );
    expect(screen.queryByRole("alert")).toBeNull();
  });
});
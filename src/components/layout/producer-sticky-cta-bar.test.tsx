import { cleanup, render, screen } from "@testing-library/react";
import { describe, expect, it, afterEach } from "vitest";

import { ProducerStickyCtaBar } from "@/components/layout/producer-sticky-cta-bar";
import {
  producerBottomNavContentPaddingStyle,
  producerFormFooterStackHeightRem,
  producerStickyCtaContentPaddingStyle,
} from "@/lib/layout/producer-bottom-nav-layout";

afterEach(() => {
  cleanup();
});

describe("producerBottomNavContentPaddingStyle", () => {
  it("includes nav height and safe-area", () => {
    expect(producerBottomNavContentPaddingStyle()).toEqual({
      paddingBottom:
        "calc(4rem + env(safe-area-inset-bottom, 0px))",
    });
  });
});

describe("producerFormFooterStackHeightRem", () => {
  it("matches single Save row footer", () => {
    expect(producerFormFooterStackHeightRem(1)).toBe(4.75);
  });

  it("matches delete + Save footer", () => {
    expect(producerFormFooterStackHeightRem(2)).toBe(8);
  });
});

describe("producerStickyCtaContentPaddingStyle", () => {
  it("includes nav and pickup location create footer", () => {
    expect(
      producerStickyCtaContentPaddingStyle(false, {
        stickyStackRem: producerFormFooterStackHeightRem(1),
      }),
    ).toEqual({
      paddingBottom:
        "calc(4rem + 4.75rem + 0rem + env(safe-area-inset-bottom, 0px))",
    });
  });

  it("includes nav and pickup location edit footer", () => {
    expect(
      producerStickyCtaContentPaddingStyle(false, {
        stickyStackRem: producerFormFooterStackHeightRem(2),
      }),
    ).toEqual({
      paddingBottom:
        "calc(4rem + 8rem + 0rem + env(safe-area-inset-bottom, 0px))",
    });
  });
});

describe("ProducerStickyCtaBar", () => {
  it("sits above producer bottom nav", () => {
    render(
      <ProducerStickyCtaBar>
        <button type="button">Save</button>
      </ProducerStickyCtaBar>,
    );
    const button = screen.getByRole("button", { name: "Save" });
    expect(button.parentElement?.className).toContain("bottom-16");
    expect(button.parentElement?.className).toContain("z-[45]");
  });
});
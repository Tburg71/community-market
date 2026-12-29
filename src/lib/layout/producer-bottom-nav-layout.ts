import type { CSSProperties } from "react";

import { memberStickyCtaContentPaddingStyle } from "@/components/layout/member-sticky-cta-bar";

/** Producer bottom nav height (`h-16`), docs/ui.md §2.2. */
export const PRODUCER_BOTTOM_NAV_HEIGHT_REM = 4;

export function producerBottomNavContentPaddingStyle(): CSSProperties {
  return {
    paddingBottom: `calc(${PRODUCER_BOTTOM_NAV_HEIGHT_REM}rem + env(safe-area-inset-bottom, 0px))`,
  };
}

/** Tailwind-safe scroll padding when producer bottom nav is present. */
export const producerBottomNavScrollPaddingClassName =
  "pb-[calc(4rem+env(safe-area-inset-bottom,0px))]";

export function producerStickyCtaContentPaddingStyle(
  hasExtraStickyStack = false,
  options?: { stickyStackRem?: number; alertRem?: number },
): CSSProperties {
  return memberStickyCtaContentPaddingStyle(hasExtraStickyStack, {
    navRem: PRODUCER_BOTTOM_NAV_HEIGHT_REM,
    ...options,
  });
}

const FORM_FOOTER_PADDING_Y_REM = 2;
const FORM_FOOTER_BUTTON_ROW_REM = 2.75;
const FORM_FOOTER_ROW_GAP_REM = 0.5;

export function producerFormFooterStackHeightRem(buttonRowCount: number): number {
  if (buttonRowCount <= 0) return 0;
  const rowGapRem =
    buttonRowCount > 1 ? (buttonRowCount - 1) * FORM_FOOTER_ROW_GAP_REM : 0;
  const rowsRem = buttonRowCount * FORM_FOOTER_BUTTON_ROW_REM;
  return FORM_FOOTER_PADDING_Y_REM + rowsRem + rowGapRem;
}
"use client";

import {
  forwardRef,
  useEffect,
  type CSSProperties,
  type ReactNode,
  type RefObject,
} from "react";

/** Scroll target for in-flow submit errors (e.g. note validation), not fixed CTA stack errors. */
export function scrollSubmitErrorIntoView(
  element: HTMLElement | null | undefined,
  options?: ScrollIntoViewOptions,
): void {
  element?.scrollIntoView({
    block: "start",
    behavior: "smooth",
    ...options,
  });
}

/**
 * Scroll an in-flow error banner into view when it appears (e.g. note field errors).
 * Submit errors on pages with {@link MemberStickyCtaBar} belong in the bar's `error` prop
 * so they are not painted under the fixed CTA or bottom nav.
 */
export function useMemberStickyCtaErrorScroll(
  errorMessage: string | null | undefined,
  targetRef: RefObject<HTMLElement | null>,
) {
  useEffect(() => {
    if (!errorMessage?.trim()) return;
    const frame = requestAnimationFrame(() => {
      scrollSubmitErrorIntoView(targetRef.current);
    });
    return () => cancelAnimationFrame(frame);
  }, [errorMessage, targetRef]);
}

const MEMBER_STICKY_CTA_BAR_PADDING_Y_REM = 1.5;
const MEMBER_STICKY_CTA_ROW_GAP_REM = 0.5;
const MEMBER_STICKY_CTA_PRIMARY_ROW_REM = 3;

/**
 * Fixed {@link MemberStickyCtaBar} height from visible rows (py-3, gap-2, h-12 buttons).
 * Default single-row stack matches 4.5rem (checkout).
 */
export function memberStickyCtaStackHeightRem(
  rowHeightsRem: readonly number[],
  options?: { bannerRem?: number },
): number {
  const bannerRem = options?.bannerRem ?? 0;
  const rowGapRem =
    rowHeightsRem.length > 1
      ? (rowHeightsRem.length - 1) * MEMBER_STICKY_CTA_ROW_GAP_REM
      : 0;
  const rowsRem = rowHeightsRem.reduce((sum, height) => sum + height, 0);
  return (
    MEMBER_STICKY_CTA_BAR_PADDING_Y_REM + bannerRem + rowsRem + rowGapRem
  );
}

/** Bottom padding for member pages with sticky CTA + bottom nav (docs/ui.md §2.2). */
export function memberStickyCtaContentPaddingStyle(
  hasExtraStickyStack = false,
  options?: { stickyStackRem?: number; navRem?: number; alertRem?: number },
): CSSProperties {
  const navRem = options?.navRem ?? 4;
  const stickyStackRem =
    options?.stickyStackRem ??
    memberStickyCtaStackHeightRem([MEMBER_STICKY_CTA_PRIMARY_ROW_REM]);
  const alertRem =
    options?.alertRem ?? (hasExtraStickyStack ? 3.5 : 0);
  return {
    paddingBottom: `calc(${navRem}rem + ${stickyStackRem}rem + ${alertRem}rem + env(safe-area-inset-bottom, 0px))`,
  };
}

/**
 * @deprecated Prefer {@link memberStickyCtaContentPaddingStyle}; Tailwind only emits
 * scanned `pb-[calc(...)]` utilities, so runtime class strings are dropped from CSS.
 */
export function memberStickyCtaContentPadding(
  hasExtraStickyStack = false,
  options?: { stickyStackRem?: number; navRem?: number; alertRem?: number },
): string {
  const navRem = options?.navRem ?? 4;
  const stickyStackRem =
    options?.stickyStackRem ??
    memberStickyCtaStackHeightRem([MEMBER_STICKY_CTA_PRIMARY_ROW_REM]);
  const alertRem =
    options?.alertRem ?? (hasExtraStickyStack ? 3.5 : 0);
  return `pb-[calc(${navRem}rem+${stickyStackRem}rem+${alertRem}rem+env(safe-area-inset-bottom,0px))]`;
}

/** Inline submit error in scrollable page content (no adjacent fixed CTA). */
export const MemberInlineSubmitError = forwardRef<
  HTMLDivElement,
  { children: ReactNode }
>(function MemberInlineSubmitError({ children }, ref) {
  return (
    <div
      ref={ref}
      className="scroll-mt-20 rounded-md bg-danger/10 px-3 py-2 text-sm text-danger"
      role="alert"
    >
      {children}
    </div>
  );
});

/** @deprecated Use `MemberStickyCtaBar` `error` prop instead. */
export const MemberStickyCtaAlert = forwardRef<
  HTMLParagraphElement,
  { children: ReactNode }
>(function MemberStickyCtaAlert({ children }, ref) {
  return (
    <p
      ref={ref}
      className="mb-2 rounded-md bg-danger/10 px-3 py-2 text-sm text-danger"
      role="alert"
    >
      {children}
    </p>
  );
});

/** Fixed stack above member bottom nav (`bottom-16`): optional error row, then CTA children. */
export const MemberStickyCtaBar = forwardRef<
  HTMLDivElement,
  {
    /** Submit/action error rendered above children inside this fixed stack (not occluded by nav). */
    error?: ReactNode;
    /** @deprecated Use `error` instead. */
    alert?: ReactNode;
    children: ReactNode;
  }
>(function MemberStickyCtaBar({ error, alert, children }, ref) {
  const errorContent = error ?? alert;
  return (
    <div
      ref={ref}
      className="fixed inset-x-0 bottom-16 z-[45] mx-auto flex max-w-lg flex-col border-t border-neutral-200 bg-white px-4 py-3 shadow-[var(--shadow-sticky)]"
    >
      {errorContent ? (
        <div
          className="mb-2 rounded-md bg-danger/10 px-3 py-2 text-sm text-danger"
          role="alert"
        >
          {errorContent}
        </div>
      ) : null}
      {children}
    </div>
  );
});
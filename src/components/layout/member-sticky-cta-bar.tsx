"use client";

import {
  forwardRef,
  useEffect,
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

/** Bottom padding for member pages with sticky CTA + bottom nav (docs/ui.md §2.2). */
export function memberStickyCtaContentPadding(
  hasExtraStickyStack = false,
  options?: { stickyStackRem?: number; navRem?: number; alertRem?: number },
): string {
  const navRem = options?.navRem ?? 4;
  const stickyStackRem = options?.stickyStackRem ?? 4.5;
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
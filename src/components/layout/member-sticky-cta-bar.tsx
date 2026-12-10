"use client";

import {
  forwardRef,
  useEffect,
  type ReactNode,
  type RefObject,
} from "react";

/** Scroll target for submit errors — must live in normal document flow, not `position: fixed`. */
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
 * When a submit error appears, scroll an in-flow banner into view.
 * Do not attach this to `MemberStickyCtaBar` (`position: fixed`): `scrollIntoView` on
 * fixed elements does not move the document, so the message can stay off-screen.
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

/** Inline submit error in scrollable page content (danger badge styling, docs/ui.md §3.6). */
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

/** @deprecated Prefer {@link MemberInlineSubmitError} in page content; fixed alerts are not scroll-reliable. */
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

/** Fixed bar above member bottom nav. */
export const MemberStickyCtaBar = forwardRef<
  HTMLDivElement,
  {
    /** @deprecated Use {@link MemberInlineSubmitError} in scrollable content instead. */
    alert?: ReactNode;
    children: ReactNode;
  }
>(function MemberStickyCtaBar({ alert, children }, ref) {
  return (
    <div
      ref={ref}
      className="fixed inset-x-0 bottom-16 z-30 mx-auto max-w-lg border-t border-neutral-200 bg-white px-4 py-3 shadow-[var(--shadow-sticky)]"
    >
      {alert}
      {children}
    </div>
  );
});
"use client";

import {
  forwardRef,
  useEffect,
  type ReactNode,
  type RefObject,
} from "react";

/** Scroll the sticky CTA (or alert) into view when a submit error appears. */
export function useMemberStickyCtaErrorScroll(
  errorMessage: string | null | undefined,
  targetRef: RefObject<HTMLElement | null>,
) {
  useEffect(() => {
    if (!errorMessage?.trim()) return;
    const frame = requestAnimationFrame(() => {
      targetRef.current?.scrollIntoView({
        block: "nearest",
        behavior: "smooth",
      });
    });
    return () => cancelAnimationFrame(frame);
  }, [errorMessage, targetRef]);
}

/** Bottom padding for member pages with sticky CTA + bottom nav (docs/ui.md §2.2). */
export function memberStickyCtaContentPadding(
  hasAlert: boolean,
  options?: { stickyStackRem?: number; navRem?: number },
): string {
  const navRem = options?.navRem ?? 4;
  const stickyStackRem = options?.stickyStackRem ?? 4.5;
  const alertRem = hasAlert ? 3.5 : 0;
  return `pb-[calc(${navRem}rem+${stickyStackRem}rem+${alertRem}rem+env(safe-area-inset-bottom,0px))]`;
}

/** Inline alert shown inside a member sticky CTA bar (above bottom nav). */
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

/** Fixed bar above member bottom nav; pass submit errors via `alert`. */
export const MemberStickyCtaBar = forwardRef<
  HTMLDivElement,
  {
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
"use client";

import { forwardRef, type ReactNode } from "react";

import { useMemberStickyCtaErrorScroll } from "@/components/layout/member-sticky-cta-bar";

export {
  PRODUCER_BOTTOM_NAV_HEIGHT_REM,
  producerBottomNavContentPaddingStyle,
  producerBottomNavScrollPaddingClassName,
  producerFormFooterStackHeightRem,
  producerStickyCtaContentPaddingStyle,
} from "@/lib/layout/producer-bottom-nav-layout";

export { useMemberStickyCtaErrorScroll };

/** Fixed action stack above producer bottom nav (`bottom-16`). */
export const ProducerStickyCtaBar = forwardRef<
  HTMLDivElement,
  {
    error?: ReactNode;
    children: ReactNode;
  }
>(function ProducerStickyCtaBar({ error, children }, ref) {
  return (
    <div
      ref={ref}
      className="fixed inset-x-0 bottom-16 z-[45] mx-auto flex max-w-lg flex-col gap-2 border-t border-neutral-200 bg-neutral-50 p-4 shadow-[var(--shadow-sticky)]"
    >
      {error ? (
        <div
          className="rounded-md bg-danger/10 px-3 py-2 text-sm text-danger"
          role="alert"
        >
          {error}
        </div>
      ) : null}
      {children}
    </div>
  );
});
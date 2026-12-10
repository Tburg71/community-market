import type { ReactNode } from "react";

/** Inline alert shown inside a member sticky CTA bar (above bottom nav). */
export function MemberStickyCtaAlert({
  children,
}: {
  children: ReactNode;
}) {
  return (
    <p
      className="mb-2 rounded-md bg-danger/10 px-3 py-2 text-sm text-danger"
      role="alert"
    >
      {children}
    </p>
  );
}

/** Fixed bar above member bottom nav; pass submit errors via `alert`. */
export function MemberStickyCtaBar({
  alert,
  children,
}: {
  alert?: ReactNode;
  children: ReactNode;
}) {
  return (
    <div className="fixed inset-x-0 bottom-16 z-30 mx-auto max-w-lg border-t border-neutral-200 bg-white px-4 py-3 shadow-[var(--shadow-sticky)]">
      {alert}
      {children}
    </div>
  );
}
import Link from "next/link";
import { ChevronLeft } from "lucide-react";
import type { ReactNode } from "react";

export function AppHeader({
  title,
  showBack = true,
  backHref = "/",
  action,
}: {
  title: string;
  showBack?: boolean;
  backHref?: string;
  action?: ReactNode;
}) {
  return (
    <header className="sticky top-0 z-40 flex h-14 items-center justify-between gap-2 border-b border-neutral-200 bg-white px-2">
      <div className="flex w-11 justify-start">
        {showBack ? (
          <Link
            href={backHref}
            className="flex h-11 w-11 items-center justify-center rounded-md text-neutral-900"
            aria-label="Back"
          >
            <ChevronLeft size={24} aria-hidden />
          </Link>
        ) : null}
      </div>
      <h1 className="min-w-0 flex-1 truncate text-center text-base font-semibold text-neutral-900">
        {title}
      </h1>
      <div className="flex w-11 justify-end">{action}</div>
    </header>
  );
}
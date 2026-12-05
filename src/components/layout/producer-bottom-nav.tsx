"use client";

import {
  Calendar,
  ClipboardList,
  LayoutDashboard,
  Package,
  Settings,
  type LucideIcon,
} from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";

const tabs: {
  href: string;
  label: string;
  icon: LucideIcon;
  match: (pathname: string) => boolean;
}[] = [
  {
    href: "/producer",
    label: "Dashboard",
    icon: LayoutDashboard,
    match: (p) => p === "/producer",
  },
  {
    href: "/producer/products",
    label: "Products",
    icon: Package,
    match: (p) => p.startsWith("/producer/products"),
  },
  {
    href: "/producer/batches/new",
    label: "Batches",
    icon: Calendar,
    match: (p) => p.startsWith("/producer/batches"),
  },
  {
    href: "/producer/orders",
    label: "Orders",
    icon: ClipboardList,
    match: (p) => p.startsWith("/producer/orders"),
  },
  {
    href: "/producer/settings",
    label: "Settings",
    icon: Settings,
    match: (p) => p.startsWith("/producer/settings"),
  },
];

export function ProducerBottomNav() {
  const pathname = usePathname();

  if (pathname.startsWith("/producer/start")) {
    return null;
  }

  return (
    <nav
      aria-label="Producer"
      className="fixed inset-x-0 bottom-0 z-50 mx-auto max-w-lg border-t border-neutral-200 bg-white pb-[env(safe-area-inset-bottom)] shadow-[var(--shadow-sticky)]"
    >
      <ul className="grid h-16 grid-cols-5">
        {tabs.map(({ href, label, icon: Icon, match }) => {
          const active = match(pathname);
          return (
            <li key={href}>
              <Link
                href={href}
                className="flex h-16 min-w-11 flex-col items-center justify-center gap-0.5 px-1 text-[11px] font-medium"
                aria-current={active ? "page" : undefined}
              >
                <Icon
                  size={24}
                  className={active ? "text-primary" : "text-neutral-700"}
                  aria-hidden
                />
                <span className={active ? "text-primary" : "text-neutral-700"}>
                  {label}
                </span>
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
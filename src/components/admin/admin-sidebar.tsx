"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

import { ADMIN_NAV_ITEMS } from "@/components/admin/admin-nav";

function isActivePath(pathname: string, href: string): boolean {
  if (href === "/admin") {
    return pathname === "/admin";
  }
  return pathname === href || pathname.startsWith(`${href}/`);
}

export function AdminSidebar({
  showFounderNav,
  className = "",
}: {
  showFounderNav: boolean;
  className?: string;
}) {
  const pathname = usePathname();

  return (
    <nav
      className={`flex flex-col gap-0.5 ${className}`}
      aria-label="Admin navigation"
    >
      {ADMIN_NAV_ITEMS.filter(
        (item) => !item.founderOnly || showFounderNav,
      ).map((item) => {
        const active = isActivePath(pathname, item.href);
        const Icon = item.icon;
        return (
          <Link
            key={item.href}
            href={item.href}
            className={`flex h-11 min-h-11 items-center gap-3 rounded-md px-3 text-sm font-medium ${
              active
                ? "border-l-4 border-primary bg-primary-tint pl-2 text-primary"
                : "border-l-4 border-transparent text-neutral-700 hover:bg-neutral-100"
            }`}
          >
            <Icon size={20} aria-hidden className="shrink-0" />
            <span className="truncate">{item.label}</span>
          </Link>
        );
      })}
    </nav>
  );
}
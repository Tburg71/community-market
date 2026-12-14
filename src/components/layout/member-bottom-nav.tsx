"use client";

import {
  Briefcase,
  Home,
  List,
  MessageCircle,
  Search,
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
  { href: "/", label: "Home", icon: Home, match: (p) => p === "/" },
  { href: "/browse", label: "Browse", icon: Search, match: (p) => p.startsWith("/browse") },
  { href: "/skills", label: "Skills", icon: Briefcase, match: (p) => p.startsWith("/skills") },
  { href: "/activity", label: "Activity", icon: List, match: (p) => p.startsWith("/activity") },
  { href: "/feedback", label: "Feedback", icon: MessageCircle, match: (p) => p.startsWith("/feedback") },
  { href: "/settings", label: "Settings", icon: Settings, match: (p) => p.startsWith("/settings") },
];

export function MemberBottomNav() {
  const pathname = usePathname();

  return (
    <nav
      aria-label="Main"
      className="fixed inset-x-0 bottom-0 z-50 max-w-lg border-t border-neutral-200 bg-white pb-[env(safe-area-inset-bottom)] shadow-[var(--shadow-sticky)]"
    >
      <ul className="grid h-16 grid-cols-6">
        {tabs.map(({ href, label, icon: Icon, match }) => {
          const active = match(pathname);
          return (
            <li key={href}>
              <Link
                href={href}
                className="flex h-16 min-w-11 flex-col items-center justify-center gap-0.5 px-1 text-[11px] font-medium"
                aria-current={active ? "page" : undefined}
              >
                <Icon size={24} className={active ? "text-primary" : "text-neutral-700"} aria-hidden />
                <span className={active ? "text-primary" : "text-neutral-700"}>{label}</span>
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

import type { ReactNode } from "react";

import { SignOutButton } from "@/components/auth/sign-out-button";
import { AdminSidebar } from "@/components/admin/admin-sidebar";

export function AdminShell({
  children,
  adminName,
  showFounderNav,
}: {
  children: ReactNode;
  adminName: string;
  showFounderNav: boolean;
}) {
  return (
    <div className="min-h-dvh bg-neutral-50 lg:flex">
      <aside className="hidden w-60 shrink-0 border-r border-neutral-200 bg-white lg:flex lg:flex-col">
        <div className="border-b border-neutral-200 px-4 py-4">
          <p className="text-xs font-semibold uppercase tracking-wide text-neutral-500">
            Community admin
          </p>
          <p className="mt-1 truncate text-sm font-semibold text-neutral-900">
            {adminName}
          </p>
        </div>
        <div className="flex-1 overflow-y-auto p-2">
          <AdminSidebar showFounderNav={showFounderNav} />
        </div>
        <div className="border-t border-neutral-200 p-3">
          <SignOutButton variant="admin" />
        </div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex h-14 items-center justify-between gap-3 border-b border-neutral-200 bg-white px-4 lg:px-6">
          <p className="text-sm font-semibold text-neutral-900 lg:hidden">
            Admin
          </p>
          <div className="hidden text-sm text-neutral-700 lg:block">
            Signed in as <span className="font-semibold text-neutral-900">{adminName}</span>
          </div>
          <div className="lg:hidden">
            <SignOutButton variant="admin" className="max-w-36" />
          </div>
        </header>
        <main className="mx-auto w-full max-w-[1200px] flex-1 px-4 py-6 lg:px-6">
          {children}
        </main>
      </div>
    </div>
  );
}
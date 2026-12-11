import type { ReactNode } from "react";

import { AdminShell } from "@/components/admin/admin-shell";
import { auth } from "@/lib/auth";
import { hasAdminAccess } from "@/lib/roles";

export default async function AdminConsoleLayout({
  children,
}: {
  children: ReactNode;
}) {
  const session = await auth();
  const roles = session?.user?.roles ?? [];
  const showFounderNav = roles.includes("founder");
  const adminName =
    session?.user?.name ?? session?.user?.email ?? "Administrator";

  if (!hasAdminAccess(roles)) {
    return children;
  }

  return (
    <AdminShell adminName={adminName} showFounderNav={showFounderNav}>
      {children}
    </AdminShell>
  );
}
import type { RoleKind } from "@prisma/client";

import { hasAdminAccess } from "@/lib/roles";

/** UC-SC-83: unauthenticated guests sign in; signed-in non-admins get 403. */
export type AdminConsoleGuardResult =
  | "allow"
  | "redirect_signin"
  | "forbidden";

export function adminConsoleGuard(
  isAuthenticated: boolean,
  roles: RoleKind[] | undefined,
): AdminConsoleGuardResult {
  if (hasAdminAccess(roles)) {
    return "allow";
  }
  if (!isAuthenticated) {
    return "redirect_signin";
  }
  return "forbidden";
}
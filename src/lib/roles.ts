import type { RoleKind } from "@prisma/client";

export function hasAdminAccess(roles: RoleKind[] | string[] | undefined): boolean {
  if (!roles?.length) return false;
  return roles.includes("admin") || roles.includes("founder");
}

export function hasProducerAccess(
  roles: RoleKind[] | string[] | undefined,
): boolean {
  if (!roles?.length) return false;
  return roles.includes("producer");
}
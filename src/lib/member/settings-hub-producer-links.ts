import type { RoleKind } from "@prisma/client";

import { hasProducerAccess } from "@/lib/roles";

export type MemberProducerHubLink = {
  href: string;
  label: string;
};

/** Dashboard-related entry points for dual-role members (ui.md §21 M17). */
export const MEMBER_PRODUCER_HUB_LINKS: MemberProducerHubLink[] = [
  { href: "/producer", label: "Producer dashboard" },
  { href: "/producer/products", label: "Products" },
  { href: "/producer/settings", label: "Producer settings" },
];

export function memberProducerHubLinksForRoles(
  roles: RoleKind[] | string[] | undefined,
): MemberProducerHubLink[] {
  if (!hasProducerAccess(roles)) {
    return [];
  }
  return MEMBER_PRODUCER_HUB_LINKS;
}
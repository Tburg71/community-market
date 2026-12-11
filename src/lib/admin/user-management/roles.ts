import type { Prisma, RoleKind } from "@prisma/client";

import { isRemovedPerson } from "./constants";

export function personHasRole(
  roles: { role: RoleKind }[] | RoleKind[],
  role: RoleKind,
): boolean {
  const kinds = roles.map((r) => (typeof r === "string" ? r : r.role));
  return kinds.includes(role);
}

export async function countActiveAdminCapable(
  tx: Prisma.TransactionClient,
): Promise<number> {
  const rows = await tx.role.findMany({
    where: { role: { in: ["admin", "founder"] } },
    distinct: ["personId"],
    select: {
      personId: true,
      person: { select: { email: true } },
    },
  });
  return rows.filter((row) => !isRemovedPerson(row.person)).length;
}
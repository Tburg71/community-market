import type { AdminActionKind, TargetEntityType } from "@prisma/client";

import { prisma } from "@/lib/db";

export async function logAdminAction(input: {
  adminId: string;
  action: AdminActionKind;
  targetPersonId?: string | null;
  targetEntityType: TargetEntityType;
  targetEntityId?: string | null;
  reason: string;
}): Promise<void> {
  await prisma.adminAction.create({
    data: {
      adminId: input.adminId,
      action: input.action,
      targetPersonId: input.targetPersonId ?? null,
      targetEntityType: input.targetEntityType,
      targetEntityId: input.targetEntityId ?? null,
      reason: input.reason.trim(),
    },
  });
}
import type { Prisma } from "@prisma/client";

import { prisma } from "@/lib/db";
import { dispatchProducerCapLifoNotification } from "@/lib/sms/plan-notifications";

import {
  countActiveProductsForProducer,
  loadProducerCapacityConfig,
  resolveProducerActiveProductLimit,
} from "./capacity-limits";

export type ProducerCapLifoTrigger =
  | "paid_through_lapsed"
  | "sponsor_through_lapsed"
  | "admin_downgrade";

async function pauseProductAndBatches(
  tx: Prisma.TransactionClient,
  productId: string,
): Promise<void> {
  await tx.product.update({
    where: { id: productId },
    data: { status: "paused" },
  });
  await tx.batch.updateMany({
    where: {
      productId,
      status: { in: ["scheduled", "open", "closed", "ready"] },
    },
    data: { paused: true },
  });
}

async function resolveFounderAdminId(): Promise<string> {
  const founder = await prisma.role.findFirst({
    where: { role: "founder" },
    select: { personId: true },
  });
  if (!founder) {
    throw new Error("Founder role not found for automated AdminAction");
  }
  return founder.personId;
}

/** LIFO auto-pause when elevated limits end (§5.12.1). No-op when within free cap. */
export async function runProducerCapLifoPause(input: {
  producerId: string;
  trigger: ProducerCapLifoTrigger;
  adminId?: string;
  now?: Date;
}): Promise<{ pausedCount: number }> {
  const config = await loadProducerCapacityConfig();
  const freeLimit = resolveProducerActiveProductLimit(config, false);
  const activeCount = await countActiveProductsForProducer(input.producerId);
  if (activeCount <= freeLimit) {
    return { pausedCount: 0 };
  }

  const excess = activeCount - freeLimit;
  const toPause = await prisma.product.findMany({
    where: { producerId: input.producerId, status: "active" },
    orderBy: { createdAt: "desc" },
    take: excess,
    select: { id: true },
  });

  if (toPause.length === 0) {
    return { pausedCount: 0 };
  }

  const adminId = input.adminId ?? (await resolveFounderAdminId());
  const reason = `LIFO paused ${toPause.length} active listing(s) after elevated limits ended (${input.trigger}). Free cap is ${freeLimit}.`;

  await prisma.$transaction(async (tx) => {
    for (const row of toPause) {
      await pauseProductAndBatches(tx, row.id);
    }
    await tx.adminAction.create({
      data: {
        adminId,
        action: "producer_cap_lifo_pause",
        targetPersonId: input.producerId,
        targetEntityType: "person",
        targetEntityId: input.producerId,
        reason,
      },
    });
  });

  await dispatchProducerCapLifoNotification({
    producerId: input.producerId,
    pausedCount: toPause.length,
    freeActiveLimit: freeLimit,
  });

  return { pausedCount: toPause.length };
}

export async function maybeRunLifoAfterElevationEnds(input: {
  producerId: string;
  wasElevated: boolean;
  isElevated: boolean;
  trigger: ProducerCapLifoTrigger;
  adminId?: string;
  now?: Date;
}): Promise<void> {
  if (input.wasElevated && !input.isElevated) {
    await runProducerCapLifoPause({
      producerId: input.producerId,
      trigger: input.trigger,
      adminId: input.adminId,
      now: input.now,
    });
  }
}
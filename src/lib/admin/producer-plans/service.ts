import type { ProducerPlanTier } from "@prisma/client";

import { isRemovedPerson } from "@/lib/admin/user-management/constants";
import { validateAdminReason } from "@/lib/admin/user-management/validate";
import { prisma } from "@/lib/db";
import { dispatchPlanUpdatedNotification } from "@/lib/sms/plan-notifications";
import {
  computeHasElevatedProducerLimits,
  loadProducerPlanSnapshot,
} from "@/lib/producer/capacity-limits";
import { maybeRunLifoAfterElevationEnds } from "@/lib/producer/lifo-cap-pause";

export type ServiceError = { ok: false; status: number; error: string };
export type ServiceOk<T> = { ok: true; data: T };

async function ensureProducer(personId: string) {
  const person = await prisma.person.findUnique({
    where: { id: personId },
    select: {
      id: true,
      email: true,
      roles: { select: { role: true } },
    },
  });
  if (!person) return { kind: "not_found" as const };
  if (isRemovedPerson(person)) return { kind: "removed" as const };
  if (!person.roles.some((r) => r.role === "producer")) {
    return { kind: "not_producer" as const };
  }
  return { kind: "ok" as const, personId: person.id };
}

async function applyPlanChange(input: {
  adminId: string;
  producerId: string;
  tier: ProducerPlanTier;
  paidThrough: Date | null;
  sponsorThrough?: Date | null;
  logReason: string;
  smsSummary: string;
}): Promise<void> {
  await prisma.$transaction(async (tx) => {
    const existing = await tx.producerPlan.findUnique({
      where: { producerId: input.producerId },
      select: { sponsorThrough: true },
    });
    const sponsorThrough =
      input.sponsorThrough !== undefined ?
        input.sponsorThrough
      : (existing?.sponsorThrough ?? null);

    await tx.producerPlan.upsert({
      where: { producerId: input.producerId },
      create: {
        producerId: input.producerId,
        tier: input.tier,
        paidThrough: input.paidThrough,
        sponsorThrough,
      },
      update: {
        tier: input.tier,
        paidThrough: input.paidThrough,
        sponsorThrough,
      },
    });
    await tx.adminAction.create({
      data: {
        adminId: input.adminId,
        action: "other",
        targetPersonId: input.producerId,
        targetEntityType: "person",
        targetEntityId: input.producerId,
        reason: input.logReason,
      },
    });
  });

  await dispatchPlanUpdatedNotification({
    producerId: input.producerId,
    summary: input.smsSummary,
  });
}

export async function adminSetProducerPaidThrough(input: {
  adminId: string;
  producerId: string;
  paidThrough: Date;
  reason: string;
}): Promise<ServiceOk<{ paidThrough: Date }> | ServiceError> {
  const reasonError = validateAdminReason(input.reason);
  if (reasonError) {
    return { ok: false, status: 422, error: reasonError };
  }

  if (Number.isNaN(input.paidThrough.getTime())) {
    return { ok: false, status: 422, error: "Invalid paid-through date" };
  }

  const producer = await ensureProducer(input.producerId);
  if (producer.kind === "not_found") {
    return { ok: false, status: 404, error: "Producer not found" };
  }
  if (producer.kind === "removed") {
    return { ok: false, status: 409, error: "Producer account is removed" };
  }
  if (producer.kind === "not_producer") {
    return { ok: false, status: 422, error: "User is not a producer" };
  }

  const dateLabel = input.paidThrough.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
  const logReason = `Set paid-through to ${dateLabel}: ${input.reason.trim()}`;

  const wasElevated = computeHasElevatedProducerLimits(
    await loadProducerPlanSnapshot(input.producerId),
  );

  await applyPlanChange({
    adminId: input.adminId,
    producerId: input.producerId,
    tier: "paid",
    paidThrough: input.paidThrough,
    logReason,
    smsSummary: `Your producer plan paid-through date was updated to ${dateLabel}.`,
  });

  await maybeRunLifoAfterElevationEnds({
    producerId: input.producerId,
    wasElevated,
    isElevated: computeHasElevatedProducerLimits(
      await loadProducerPlanSnapshot(input.producerId),
    ),
    trigger: "paid_through_lapsed",
    adminId: input.adminId,
  });

  return { ok: true, data: { paidThrough: input.paidThrough } };
}

export async function adminSetProducerTierPaid(input: {
  adminId: string;
  producerId: string;
  paidThrough?: Date | null;
  reason: string;
}): Promise<ServiceOk<{ tier: "paid" }> | ServiceError> {
  const reasonError = validateAdminReason(input.reason);
  if (reasonError) {
    return { ok: false, status: 422, error: reasonError };
  }

  const producer = await ensureProducer(input.producerId);
  if (producer.kind === "not_found") {
    return { ok: false, status: 404, error: "Producer not found" };
  }
  if (producer.kind === "removed") {
    return { ok: false, status: 409, error: "Producer account is removed" };
  }
  if (producer.kind === "not_producer") {
    return { ok: false, status: 422, error: "User is not a producer" };
  }

  const paidThrough = input.paidThrough ?? null;

  const logReason = `Set tier to paid: ${input.reason.trim()}`;
  const smsSummary =
    paidThrough ?
      `Your producer plan was upgraded to paid (through ${paidThrough.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })}).`
    : "Your producer plan was upgraded to paid. Contact admin if you need a paid-through date set.";

  const wasElevated = computeHasElevatedProducerLimits(
    await loadProducerPlanSnapshot(input.producerId),
  );

  await applyPlanChange({
    adminId: input.adminId,
    producerId: input.producerId,
    tier: "paid",
    paidThrough,
    logReason,
    smsSummary,
  });

  await maybeRunLifoAfterElevationEnds({
    producerId: input.producerId,
    wasElevated,
    isElevated: computeHasElevatedProducerLimits(
      await loadProducerPlanSnapshot(input.producerId),
    ),
    trigger: "admin_downgrade",
    adminId: input.adminId,
  });

  return { ok: true, data: { tier: "paid" } };
}

export async function adminSetProducerTierFree(input: {
  adminId: string;
  producerId: string;
  reason: string;
}): Promise<ServiceOk<{ tier: "free" }> | ServiceError> {
  const reasonError = validateAdminReason(input.reason);
  if (reasonError) {
    return { ok: false, status: 422, error: reasonError };
  }

  const producer = await ensureProducer(input.producerId);
  if (producer.kind === "not_found") {
    return { ok: false, status: 404, error: "Producer not found" };
  }
  if (producer.kind === "removed") {
    return { ok: false, status: 409, error: "Producer account is removed" };
  }
  if (producer.kind === "not_producer") {
    return { ok: false, status: 422, error: "User is not a producer" };
  }

  const existing = await prisma.producerPlan.findUnique({
    where: { producerId: input.producerId },
    select: { paidThrough: true },
  });

  const logReason = `Set tier to free: ${input.reason.trim()}`;

  const wasElevated = computeHasElevatedProducerLimits(
    await loadProducerPlanSnapshot(input.producerId),
  );

  await applyPlanChange({
    adminId: input.adminId,
    producerId: input.producerId,
    tier: "free",
    paidThrough: existing?.paidThrough ?? null,
    logReason,
    smsSummary:
      "Your producer plan was changed to the free tier. Existing media is preserved.",
  });

  await maybeRunLifoAfterElevationEnds({
    producerId: input.producerId,
    wasElevated,
    isElevated: computeHasElevatedProducerLimits(
      await loadProducerPlanSnapshot(input.producerId),
    ),
    trigger: "admin_downgrade",
    adminId: input.adminId,
  });

  return { ok: true, data: { tier: "free" } };
}

export async function adminSetProducerSponsorThrough(input: {
  adminId: string;
  producerId: string;
  sponsorThrough: Date;
  reason: string;
}): Promise<ServiceOk<{ sponsorThrough: Date }> | ServiceError> {
  const reasonError = validateAdminReason(input.reason);
  if (reasonError) {
    return { ok: false, status: 422, error: reasonError };
  }

  if (Number.isNaN(input.sponsorThrough.getTime())) {
    return { ok: false, status: 422, error: "Invalid sponsor-through date" };
  }

  const producer = await ensureProducer(input.producerId);
  if (producer.kind === "not_found") {
    return { ok: false, status: 404, error: "Producer not found" };
  }
  if (producer.kind === "removed") {
    return { ok: false, status: 409, error: "Producer account is removed" };
  }
  if (producer.kind === "not_producer") {
    return { ok: false, status: 422, error: "User is not a producer" };
  }

  const existing = await prisma.producerPlan.findUnique({
    where: { producerId: input.producerId },
    select: { tier: true, paidThrough: true },
  });

  const dateLabel = input.sponsorThrough.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
  const logReason = `Set sponsor-through to ${dateLabel}: ${input.reason.trim()}`;

  const wasElevated = computeHasElevatedProducerLimits(
    await loadProducerPlanSnapshot(input.producerId),
  );

  await applyPlanChange({
    adminId: input.adminId,
    producerId: input.producerId,
    tier: existing?.tier ?? "free",
    paidThrough: existing?.paidThrough ?? null,
    sponsorThrough: input.sponsorThrough,
    logReason,
    smsSummary: `Your market sponsor visibility was updated through ${dateLabel}.`,
  });

  await maybeRunLifoAfterElevationEnds({
    producerId: input.producerId,
    wasElevated,
    isElevated: computeHasElevatedProducerLimits(
      await loadProducerPlanSnapshot(input.producerId),
    ),
    trigger: "sponsor_through_lapsed",
    adminId: input.adminId,
  });

  return { ok: true, data: { sponsorThrough: input.sponsorThrough } };
}
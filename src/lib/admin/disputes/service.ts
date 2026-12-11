import type { DisputeNoShowParty, DisputeStatus } from "@prisma/client";

import { prisma } from "@/lib/db";
import { logAdminAction } from "@/lib/admin/log-admin-action";
import { validateAdminReason } from "@/lib/admin/user-management/validate";

import { adminCancelLinkedOrder } from "./order-cancel";
import type { ServiceError, ServiceOk } from "./service-types";

const TERMINAL_STATUSES: DisputeStatus[] = ["resolved", "dismissed"];

function isTerminal(status: DisputeStatus): boolean {
  return TERMINAL_STATUSES.includes(status);
}

async function loadDispute(
  disputeId: string,
): Promise<
  | {
      id: string;
      status: DisputeStatus;
      reporterId: string;
      counterpartyId: string;
      orderId: string | null;
    }
  | null
> {
  return prisma.dispute.findUnique({
    where: { id: disputeId },
    select: {
      id: true,
      status: true,
      reporterId: true,
      counterpartyId: true,
      orderId: true,
    },
  });
}

async function logDisputeAction(input: {
  adminId: string;
  disputeId: string;
  targetPersonId: string | null;
  reason: string;
}): Promise<void> {
  await logAdminAction({
    adminId: input.adminId,
    action: "dispute_action",
    targetPersonId: input.targetPersonId,
    targetEntityType: "dispute",
    targetEntityId: input.disputeId,
    reason: input.reason,
  });
}

export async function adminReopenDispute(input: {
  adminId: string;
  disputeId: string;
  reason: string;
}): Promise<ServiceOk<{ status: DisputeStatus }> | ServiceError> {
  const reasonError = validateAdminReason(input.reason);
  if (reasonError) {
    return { ok: false, status: 422, error: reasonError };
  }

  const dispute = await loadDispute(input.disputeId);
  if (!dispute) {
    return { ok: false, status: 404, error: "Dispute not found" };
  }

  if (isTerminal(dispute.status)) {
    return {
      ok: false,
      status: 422,
      error: "Resolved disputes cannot be reopened",
    };
  }

  return {
    ok: false,
    status: 422,
    error: "Dispute is not closed",
  };
}

export async function adminSetDisputeInvestigating(input: {
  adminId: string;
  disputeId: string;
  reason: string;
}): Promise<ServiceOk<{ status: DisputeStatus }> | ServiceError> {
  const reasonError = validateAdminReason(input.reason);
  if (reasonError) {
    return { ok: false, status: 422, error: reasonError };
  }

  const dispute = await loadDispute(input.disputeId);
  if (!dispute) {
    return { ok: false, status: 404, error: "Dispute not found" };
  }

  if (isTerminal(dispute.status)) {
    return {
      ok: false,
      status: 422,
      error: "This dispute is already closed",
    };
  }

  if (dispute.status !== "open") {
    return {
      ok: false,
      status: 422,
      error: "Only open disputes can be set to investigating",
    };
  }

  await prisma.$transaction(async (tx) => {
    await tx.dispute.update({
      where: { id: dispute.id },
      data: { status: "investigating" },
    });
    await tx.adminAction.create({
      data: {
        adminId: input.adminId,
        action: "dispute_action",
        targetPersonId: dispute.reporterId,
        targetEntityType: "dispute",
        targetEntityId: dispute.id,
        reason: input.reason.trim(),
      },
    });
  });

  return { ok: true, data: { status: "investigating" } };
}

async function closeDispute(input: {
  adminId: string;
  disputeId: string;
  status: "resolved" | "dismissed";
  resolutionNote: string;
  reporterId: string;
  noShowParty?: DisputeNoShowParty | null;
}): Promise<void> {
  const now = new Date();
  await prisma.$transaction(async (tx) => {
    await tx.dispute.update({
      where: { id: input.disputeId },
      data: {
        status: input.status,
        resolutionNote: input.resolutionNote.trim(),
        resolvedAt: now,
        noShowParty: input.noShowParty ?? undefined,
      },
    });
    await tx.adminAction.create({
      data: {
        adminId: input.adminId,
        action: "dispute_action",
        targetPersonId: input.reporterId,
        targetEntityType: "dispute",
        targetEntityId: input.disputeId,
        reason: input.resolutionNote.trim(),
      },
    });
  });
}

export async function adminResolveDispute(input: {
  adminId: string;
  disputeId: string;
  reason: string;
}): Promise<ServiceOk<{ status: DisputeStatus }> | ServiceError> {
  const reasonError = validateAdminReason(input.reason);
  if (reasonError) {
    return { ok: false, status: 422, error: reasonError };
  }

  const dispute = await loadDispute(input.disputeId);
  if (!dispute) {
    return { ok: false, status: 404, error: "Dispute not found" };
  }

  if (isTerminal(dispute.status)) {
    return { ok: false, status: 422, error: "This dispute is already closed" };
  }

  if (dispute.status !== "open" && dispute.status !== "investigating") {
    return { ok: false, status: 422, error: "Dispute cannot be resolved" };
  }

  await closeDispute({
    adminId: input.adminId,
    disputeId: dispute.id,
    status: "resolved",
    resolutionNote: input.reason,
    reporterId: dispute.reporterId,
  });

  return { ok: true, data: { status: "resolved" } };
}

export async function adminDismissDispute(input: {
  adminId: string;
  disputeId: string;
  reason: string;
}): Promise<ServiceOk<{ status: DisputeStatus }> | ServiceError> {
  const reasonError = validateAdminReason(input.reason);
  if (reasonError) {
    return { ok: false, status: 422, error: reasonError };
  }

  const dispute = await loadDispute(input.disputeId);
  if (!dispute) {
    return { ok: false, status: 404, error: "Dispute not found" };
  }

  if (isTerminal(dispute.status)) {
    return { ok: false, status: 422, error: "This dispute is already closed" };
  }

  await closeDispute({
    adminId: input.adminId,
    disputeId: dispute.id,
    status: "dismissed",
    resolutionNote: input.reason,
    reporterId: dispute.reporterId,
  });

  return { ok: true, data: { status: "dismissed" } };
}

export async function adminDisputeCancelOrder(input: {
  adminId: string;
  disputeId: string;
  reason: string;
}): Promise<ServiceOk<{ orderId: string }> | ServiceError> {
  const reasonError = validateAdminReason(input.reason);
  if (reasonError) {
    return { ok: false, status: 422, error: reasonError };
  }

  const dispute = await loadDispute(input.disputeId);
  if (!dispute) {
    return { ok: false, status: 404, error: "Dispute not found" };
  }

  if (isTerminal(dispute.status)) {
    return { ok: false, status: 422, error: "This dispute is already closed" };
  }

  if (!dispute.orderId) {
    return { ok: false, status: 422, error: "This dispute has no linked order" };
  }

  const cancelResult = await adminCancelLinkedOrder({ orderId: dispute.orderId });
  if (!cancelResult.ok) {
    return cancelResult;
  }

  await logDisputeAction({
    adminId: input.adminId,
    disputeId: dispute.id,
    targetPersonId: dispute.reporterId,
    reason: input.reason,
  });

  await logAdminAction({
    adminId: input.adminId,
    action: "entity_cancellation",
    targetPersonId: dispute.reporterId,
    targetEntityType: "order",
    targetEntityId: dispute.orderId,
    reason: input.reason,
  });

  return cancelResult;
}

export async function adminDisputeMarkNoShow(input: {
  adminId: string;
  disputeId: string;
  party: DisputeNoShowParty;
  reason: string;
}): Promise<
  ServiceOk<{ status: DisputeStatus; noShowParty: DisputeNoShowParty }> | ServiceError
> {
  const reasonError = validateAdminReason(input.reason);
  if (reasonError) {
    return { ok: false, status: 422, error: reasonError };
  }

  const dispute = await loadDispute(input.disputeId);
  if (!dispute) {
    return { ok: false, status: 404, error: "Dispute not found" };
  }

  if (isTerminal(dispute.status)) {
    return { ok: false, status: 422, error: "This dispute is already closed" };
  }

  if (dispute.orderId) {
    const cancelResult = await adminCancelLinkedOrder({ orderId: dispute.orderId });
    if (!cancelResult.ok && cancelResult.status === 404) {
      return cancelResult;
    }
  }

  const resolutionNote = `No-show: ${input.party}. ${input.reason.trim()}`;
  await closeDispute({
    adminId: input.adminId,
    disputeId: dispute.id,
    status: "resolved",
    resolutionNote,
    reporterId: dispute.reporterId,
    noShowParty: input.party,
  });

  if (dispute.orderId) {
    await logAdminAction({
      adminId: input.adminId,
      action: "entity_cancellation",
      targetPersonId:
        input.party === "buyer" ? dispute.reporterId : dispute.counterpartyId,
      targetEntityType: "order",
      targetEntityId: dispute.orderId,
      reason: resolutionNote,
    });
  }

  return {
    ok: true,
    data: { status: "resolved", noShowParty: input.party },
  };
}
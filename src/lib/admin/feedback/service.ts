import type { FeedbackStatus } from "@prisma/client";

import { prisma } from "@/lib/db";
import { validateAdminReason } from "@/lib/admin/user-management/validate";

export type ServiceError = { ok: false; status: number; error: string };
export type ServiceOk<T> = { ok: true; data: T };

const FEEDBACK_STATUSES: FeedbackStatus[] = [
  "open",
  "planned",
  "in_progress",
  "done",
  "declined",
];

export async function adminUpdateFeedbackStatus(input: {
  adminId: string;
  feedbackId: string;
  status: FeedbackStatus;
  reason: string;
}): Promise<ServiceOk<{ status: FeedbackStatus }> | ServiceError> {
  const reasonError = validateAdminReason(input.reason);
  if (reasonError) {
    return { ok: false, status: 422, error: reasonError };
  }

  if (!FEEDBACK_STATUSES.includes(input.status)) {
    return { ok: false, status: 422, error: "Invalid status" };
  }

  const feedback = await prisma.feedback.findUnique({
    where: { id: input.feedbackId },
    select: { id: true, personId: true, status: true },
  });

  if (!feedback) {
    return { ok: false, status: 404, error: "Feedback not found" };
  }

  if (feedback.status === input.status) {
    return { ok: false, status: 422, error: "Status is already set to that value" };
  }

  const reasonWithContext = `Status → ${input.status}: ${input.reason.trim()}`;

  await prisma.$transaction(async (tx) => {
    await tx.feedback.update({
      where: { id: feedback.id },
      data: { status: input.status },
    });
    await tx.adminAction.create({
      data: {
        adminId: input.adminId,
        action: "feedback_moderation",
        targetPersonId: feedback.personId,
        targetEntityType: "feedback",
        targetEntityId: feedback.id,
        reason: reasonWithContext,
      },
    });
  });

  return { ok: true, data: { status: input.status } };
}

export async function adminUpdateFeedbackAdminNote(input: {
  adminId: string;
  feedbackId: string;
  adminNote: string;
  reason: string;
}): Promise<ServiceOk<{ adminNote: string | null }> | ServiceError> {
  const reasonError = validateAdminReason(input.reason);
  if (reasonError) {
    return { ok: false, status: 422, error: reasonError };
  }

  const trimmedNote = input.adminNote.trim();
  const adminNote = trimmedNote.length > 0 ? trimmedNote : null;
  if (adminNote && adminNote.length > 2000) {
    return { ok: false, status: 422, error: "Admin note must be at most 2000 characters" };
  }

  const feedback = await prisma.feedback.findUnique({
    where: { id: input.feedbackId },
    select: { id: true, personId: true, adminNote: true },
  });

  if (!feedback) {
    return { ok: false, status: 404, error: "Feedback not found" };
  }

  if (feedback.adminNote === adminNote) {
    return { ok: false, status: 422, error: "Admin note is unchanged" };
  }

  const reasonWithContext = `Admin note updated: ${input.reason.trim()}`;

  await prisma.$transaction(async (tx) => {
    await tx.feedback.update({
      where: { id: feedback.id },
      data: { adminNote },
    });
    await tx.adminAction.create({
      data: {
        adminId: input.adminId,
        action: "feedback_moderation",
        targetPersonId: feedback.personId,
        targetEntityType: "feedback",
        targetEntityId: feedback.id,
        reason: reasonWithContext,
      },
    });
  });

  return { ok: true, data: { adminNote } };
}
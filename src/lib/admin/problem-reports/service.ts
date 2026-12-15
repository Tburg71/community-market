import type { ProblemReportStatus } from "@prisma/client";

import { prisma } from "@/lib/db";
import { validateAdminReason } from "@/lib/admin/user-management/validate";

export type ServiceError = { ok: false; status: number; error: string };
export type ServiceOk<T> = { ok: true; data: T };

const STATUSES: ProblemReportStatus[] = [
  "open",
  "investigating",
  "resolved",
  "closed",
];

export async function adminUpdateProblemReportStatus(input: {
  adminId: string;
  reportId: string;
  status: ProblemReportStatus;
  reason: string;
}): Promise<ServiceOk<{ status: ProblemReportStatus }> | ServiceError> {
  const reasonError = validateAdminReason(input.reason);
  if (reasonError) {
    return { ok: false, status: 422, error: reasonError };
  }

  if (!STATUSES.includes(input.status)) {
    return { ok: false, status: 422, error: "Invalid status" };
  }

  const report = await prisma.problemReport.findUnique({
    where: { id: input.reportId },
    select: { id: true, personId: true, status: true },
  });

  if (!report) {
    return { ok: false, status: 404, error: "Problem report not found" };
  }

  if (report.status === input.status) {
    return { ok: false, status: 422, error: "Status is already set to that value" };
  }

  const reasonWithContext = `Status → ${input.status}: ${input.reason.trim()}`;

  await prisma.$transaction(async (tx) => {
    await tx.problemReport.update({
      where: { id: report.id },
      data: { status: input.status },
    });
    await tx.adminAction.create({
      data: {
        adminId: input.adminId,
        action: "problem_report_moderation",
        targetPersonId: report.personId,
        targetEntityType: "problem_report",
        targetEntityId: report.id,
        reason: reasonWithContext,
      },
    });
  });

  return { ok: true, data: { status: input.status } };
}

export async function adminUpdateProblemReportAdminNote(input: {
  adminId: string;
  reportId: string;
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

  const report = await prisma.problemReport.findUnique({
    where: { id: input.reportId },
    select: { id: true, personId: true, adminNote: true },
  });

  if (!report) {
    return { ok: false, status: 404, error: "Problem report not found" };
  }

  if (report.adminNote === adminNote) {
    return { ok: false, status: 422, error: "Admin note is unchanged" };
  }

  const reasonWithContext = `Admin note updated: ${input.reason.trim()}`;

  await prisma.$transaction(async (tx) => {
    await tx.problemReport.update({
      where: { id: report.id },
      data: { adminNote },
    });
    await tx.adminAction.create({
      data: {
        adminId: input.adminId,
        action: "problem_report_moderation",
        targetPersonId: report.personId,
        targetEntityType: "problem_report",
        targetEntityId: report.id,
        reason: reasonWithContext,
      },
    });
  });

  return { ok: true, data: { adminNote } };
}
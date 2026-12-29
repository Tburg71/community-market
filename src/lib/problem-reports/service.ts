import { prisma } from "@/lib/db";
import { PROBLEM_REPORT_USER_AGENT_MAX_LENGTH } from "@/lib/problem-reports/constants";
import { validateProblemReportScreenshotUpload } from "@/lib/problem-reports/screenshot-validation";
import type { CreateProblemReportBody } from "@/lib/problem-reports/validation";

export type ServiceError = { ok: false; status: number; error: string };
export type ServiceOk<T> = { ok: true; data: T };

export async function createMemberProblemReport(
  memberId: string,
  body: CreateProblemReportBody,
  userAgent: string | null,
): Promise<ServiceOk<{ id: string }> | ServiceError> {
  const trimmedAgent = userAgent?.trim() ?? "";
  const storedAgent =
    trimmedAgent.length > 0 ?
      trimmedAgent.slice(0, PROBLEM_REPORT_USER_AGENT_MAX_LENGTH)
    : null;

  if (body.screenshotMediaUploadId) {
    const screenshot = await validateProblemReportScreenshotUpload(
      memberId,
      body.screenshotMediaUploadId,
    );
    if (!screenshot.ok) {
      return {
        ok: false,
        status: screenshot.status,
        error: screenshot.error,
      };
    }
  }

  const row = await prisma.problemReport.create({
    data: {
      personId: memberId,
      title: body.title,
      description: body.description,
      pageUrl: body.pageUrl,
      userAgent: storedAgent,
      screenshotMediaUploadId: body.screenshotMediaUploadId,
    },
    select: { id: true },
  });

  return { ok: true, data: { id: row.id } };
}
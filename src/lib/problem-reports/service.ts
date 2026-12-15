import { prisma } from "@/lib/db";
import type { CreateProblemReportBody } from "@/lib/problem-reports/validation";
import { PROBLEM_REPORT_USER_AGENT_MAX_LENGTH } from "@/lib/problem-reports/constants";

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

  const row = await prisma.problemReport.create({
    data: {
      personId: memberId,
      title: body.title,
      description: body.description,
      pageUrl: body.pageUrl,
      userAgent: storedAgent,
    },
    select: { id: true },
  });

  return { ok: true, data: { id: row.id } };
}
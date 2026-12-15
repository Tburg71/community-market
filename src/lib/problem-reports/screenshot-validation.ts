import { prisma } from "@/lib/db";

export async function validateProblemReportScreenshotUpload(
  memberId: string,
  uploadId: string,
): Promise<{ ok: true } | { ok: false; status: number; error: string }> {
  const upload = await prisma.mediaUpload.findFirst({
    where: {
      id: uploadId,
      personId: memberId,
      kind: "problem_report_screenshot",
      status: "ready",
    },
    select: { id: true },
  });
  if (!upload) {
    return {
      ok: false,
      status: 422,
      error: "Screenshot upload is missing or not ready.",
    };
  }

  const attached = await prisma.problemReport.findFirst({
    where: { screenshotMediaUploadId: uploadId },
    select: { id: true },
  });
  if (attached) {
    return {
      ok: false,
      status: 409,
      error: "This screenshot is already attached to another report.",
    };
  }

  return { ok: true };
}
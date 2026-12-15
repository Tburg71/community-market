import { beforeEach, describe, expect, it, vi } from "vitest";

const { mediaUploadFindFirst, problemReportFindFirst, problemReportCreate } =
  vi.hoisted(() => ({
    mediaUploadFindFirst: vi.fn(),
    problemReportFindFirst: vi.fn(),
    problemReportCreate: vi.fn(),
  }));

vi.mock("@/lib/db", () => ({
  prisma: {
    mediaUpload: { findFirst: mediaUploadFindFirst },
    problemReport: {
      findFirst: problemReportFindFirst,
      create: problemReportCreate,
    },
  },
}));

import { createMemberProblemReport } from "@/lib/problem-reports/service";

describe("createMemberProblemReport", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    problemReportCreate.mockResolvedValue({ id: "pr_1" });
  });

  it("creates a report without a screenshot", async () => {
    const result = await createMemberProblemReport(
      "member_1",
      {
        title: "Bug",
        description: "Steps to reproduce",
        pageUrl: null,
        screenshotMediaUploadId: null,
      },
      "TestAgent/1.0",
    );

    expect(result).toEqual({ ok: true, data: { id: "pr_1" } });
    expect(mediaUploadFindFirst).not.toHaveBeenCalled();
    expect(problemReportCreate).toHaveBeenCalledWith({
      data: {
        personId: "member_1",
        title: "Bug",
        description: "Steps to reproduce",
        pageUrl: null,
        userAgent: "TestAgent/1.0",
        screenshotMediaUploadId: null,
      },
      select: { id: true },
    });
  });

  it("creates a report with a ready screenshot owned by the member", async () => {
    mediaUploadFindFirst.mockResolvedValue({ id: "up_1" });
    problemReportFindFirst.mockResolvedValue(null);

    const result = await createMemberProblemReport(
      "member_1",
      {
        title: "Bug",
        description: "Steps",
        pageUrl: null,
        screenshotMediaUploadId: "up_1",
      },
      null,
    );

    expect(result).toEqual({ ok: true, data: { id: "pr_1" } });
    expect(mediaUploadFindFirst).toHaveBeenCalledWith({
      where: {
        id: "up_1",
        personId: "member_1",
        kind: "problem_report_screenshot",
        status: "ready",
      },
      select: { id: true },
    });
    expect(problemReportCreate).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ screenshotMediaUploadId: "up_1" }),
      }),
    );
  });

  it("rejects a screenshot upload that is not owned by the member", async () => {
    mediaUploadFindFirst.mockResolvedValue(null);

    const result = await createMemberProblemReport(
      "member_1",
      {
        title: "Bug",
        description: "Steps",
        pageUrl: null,
        screenshotMediaUploadId: "foreign_up",
      },
      null,
    );

    expect(result).toEqual({
      ok: false,
      status: 422,
      error: "Screenshot upload is missing or not ready.",
    });
    expect(problemReportCreate).not.toHaveBeenCalled();
  });
});
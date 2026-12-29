import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/api/session-auth", () => ({
  requireSession: vi.fn(),
}));

vi.mock("@/lib/feedback/service", () => ({
  getMemberFeedbackBoard: vi.fn().mockResolvedValue([]),
  createMemberFeedback: vi.fn(),
}));

import { requireSession } from "@/lib/api/session-auth";
import { getMemberFeedbackBoard } from "@/lib/feedback/service";

import { GET } from "./route";

describe("GET /api/feedback pagination contract", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(requireSession).mockResolvedValue({
      ok: true,
      userId: "member_1",
    } as never);
  });

  it("forwards valid limit and offset to the feedback service", async () => {
    const response = await GET(
      new Request(
        "https://example.test/api/feedback?status=open&limit=50&offset=100",
      ),
    );

    expect(response.status).toBe(200);
    expect(getMemberFeedbackBoard).toHaveBeenCalledWith({
      memberId: "member_1",
      status: "open",
      limit: 50,
      offset: 100,
    });
  });

  it("rejects limit above 100", async () => {
    const response = await GET(
      new Request("https://example.test/api/feedback?limit=101"),
    );

    expect(response.status).toBe(422);
    expect(getMemberFeedbackBoard).not.toHaveBeenCalled();
  });

  it("rejects negative offset", async () => {
    const response = await GET(
      new Request("https://example.test/api/feedback?offset=-1"),
    );

    expect(response.status).toBe(422);
    expect(getMemberFeedbackBoard).not.toHaveBeenCalled();
  });
});
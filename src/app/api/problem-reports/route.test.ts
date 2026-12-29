import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/api/session-auth", () => ({
  requireSession: vi.fn(),
}));

vi.mock("@/lib/problem-reports/service", () => ({
  createMemberProblemReport: vi.fn(),
}));

import { requireSession } from "@/lib/api/session-auth";
import { createMemberProblemReport } from "@/lib/problem-reports/service";

import { POST } from "./route";

describe("POST /api/problem-reports", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("returns 401 when session is missing", async () => {
    vi.mocked(requireSession).mockResolvedValue({
      ok: false,
      response: new Response(JSON.stringify({ error: "Unauthorized" }), {
        status: 401,
      }),
    } as never);

    const response = await POST(
      new Request("https://example.test/api/problem-reports", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ title: "Broken checkout", description: "Steps…" }),
      }),
    );

    expect(response.status).toBe(401);
    expect(createMemberProblemReport).not.toHaveBeenCalled();
  });

  it("rejects empty description", async () => {
    vi.mocked(requireSession).mockResolvedValue({
      ok: true,
      userId: "member_1",
    } as never);

    const response = await POST(
      new Request("https://example.test/api/problem-reports", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ title: "Bug", description: "   " }),
      }),
    );

    expect(response.status).toBe(422);
    expect(createMemberProblemReport).not.toHaveBeenCalled();
  });

  it("creates a report with user agent from the request header", async () => {
    vi.mocked(requireSession).mockResolvedValue({
      ok: true,
      userId: "member_1",
    } as never);
    vi.mocked(createMemberProblemReport).mockResolvedValue({
      ok: true,
      data: { id: "pr_1" },
    });

    const response = await POST(
      new Request("https://example.test/api/problem-reports", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "User-Agent": "TestAgent/1.0",
        },
        body: JSON.stringify({
          title: "Checkout error",
          description: "1. Open cart\n2. Tap checkout\n3. Spinner forever",
          pageUrl: "https://example.test/cart",
        }),
      }),
    );

    expect(response.status).toBe(201);
    expect(createMemberProblemReport).toHaveBeenCalledWith(
      "member_1",
      {
        title: "Checkout error",
        description: "1. Open cart\n2. Tap checkout\n3. Spinner forever",
        pageUrl: "https://example.test/cart",
        screenshotMediaUploadId: null,
      },
      "TestAgent/1.0",
    );
  });
});
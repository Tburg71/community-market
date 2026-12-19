import { describe, expect, it, vi, beforeEach } from "vitest";

vi.mock("@/lib/api/admin-auth", () => ({
  requireFounder: vi.fn(),
}));

vi.mock("@/lib/system-config/service", () => ({
  founderSystemConfigSchema: { safeParse: vi.fn() },
  loadFounderSystemConfig: vi.fn(),
  updateFounderSystemConfig: vi.fn(),
}));

import { requireFounder } from "@/lib/api/admin-auth";
import {
  founderSystemConfigSchema,
  updateFounderSystemConfig,
} from "@/lib/system-config/service";

import { PATCH } from "./route";

describe("PATCH /api/admin/settings validation response", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(requireFounder).mockResolvedValue({
      ok: true,
      adminId: "founder-1",
    } as Awaited<ReturnType<typeof requireFounder>>);
  });

  it("includes fieldErrors when updateFounderSystemConfig returns them", async () => {
    vi.mocked(founderSystemConfigSchema.safeParse).mockReturnValue({
      success: true,
      data: { reason: "valid reason", feedbackVoteDailyLimit: 20 },
    } as never);
    vi.mocked(updateFounderSystemConfig).mockResolvedValue({
      ok: false,
      status: 422,
      error: "Validation failed",
      fieldErrors: {
        reason: ["Reason must be at least 3 characters"],
      },
    });

    const response = await PATCH(
      new Request("https://example.test/api/admin/settings", {
        method: "PATCH",
        body: JSON.stringify({}),
      }),
    );
    expect(response.status).toBe(422);
    const body: {
      error: string;
      details?: { fieldErrors: Record<string, string[]> };
    } = await response.json();
    expect(body.error).toBe("Validation failed");
    expect(body.details?.fieldErrors?.reason).toEqual([
      "Reason must be at least 3 characters",
    ]);
  });
});
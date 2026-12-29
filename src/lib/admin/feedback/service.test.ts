import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/db", () => ({
  prisma: {
    feedback: { findUnique: vi.fn(), update: vi.fn() },
    $transaction: vi.fn(),
  },
}));

import { prisma } from "@/lib/db";

import {
  adminUpdateFeedbackAdminNote,
  adminUpdateFeedbackStatus,
} from "./service";

describe("adminUpdateFeedbackStatus", () => {
  beforeEach(() => {
    vi.mocked(prisma.feedback.findUnique).mockReset();
    vi.mocked(prisma.$transaction).mockReset();
  });

  it("rejects empty reason", async () => {
    const result = await adminUpdateFeedbackStatus({
      adminId: "admin",
      feedbackId: "f1",
      status: "planned",
      reason: "  ",
    });
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.status).toBe(422);
  });

  it("updates status and logs moderation action", async () => {
    vi.mocked(prisma.feedback.findUnique).mockResolvedValue({
      id: "f1",
      personId: "m1",
      status: "open",
    } as never);
    const actionCreate = vi.fn();
    vi.mocked(prisma.$transaction).mockImplementation(async (fn) =>
      fn({
        feedback: { update: vi.fn() },
        adminAction: { create: actionCreate },
      } as never),
    );

    const result = await adminUpdateFeedbackStatus({
      adminId: "admin_1",
      feedbackId: "f1",
      status: "planned",
      reason: "Queued for next release",
    });

    expect(result.ok).toBe(true);
    expect(actionCreate).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          action: "feedback_moderation",
          targetEntityType: "feedback",
        }),
      }),
    );
  });
});

describe("adminUpdateFeedbackAdminNote", () => {
  beforeEach(() => {
    vi.mocked(prisma.feedback.findUnique).mockReset();
    vi.mocked(prisma.$transaction).mockReset();
  });

  it("updates admin note", async () => {
    vi.mocked(prisma.feedback.findUnique).mockResolvedValue({
      id: "f1",
      personId: "m1",
      adminNote: null,
    } as never);
    vi.mocked(prisma.$transaction).mockImplementation(async (fn) =>
      fn({
        feedback: { update: vi.fn() },
        adminAction: { create: vi.fn() },
      } as never),
    );

    const result = await adminUpdateFeedbackAdminNote({
      adminId: "admin_1",
      feedbackId: "f1",
      adminNote: "We will revisit after launch.",
      reason: "Clarify timeline for members",
    });

    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.data.adminNote).toBe("We will revisit after launch.");
    }
  });
});
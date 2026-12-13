import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/feedback/vote-rate-limit", () => ({
  countMemberFeedbackVotesToday: vi.fn(),
  startOfUtcDay: vi.fn(),
}));

vi.mock("@/lib/db", () => ({
  prisma: {
    feedback: {
      create: vi.fn(),
      findUnique: vi.fn(),
      update: vi.fn(),
      delete: vi.fn(),
      findMany: vi.fn(),
    },
    feedbackVote: {
      findUnique: vi.fn(),
      create: vi.fn(),
      deleteMany: vi.fn(),
      count: vi.fn(),
    },
    systemConfig: { findUnique: vi.fn() },
  },
}));

import { prisma } from "@/lib/db";
import {
  FEEDBACK_DECLINED_VOTE_MESSAGE,
  FEEDBACK_EDIT_BLOCKED_MESSAGE,
  FEEDBACK_VOTE_RATE_LIMIT_MESSAGE,
} from "@/lib/feedback/constants";
import {
  addMemberFeedbackVote,
  deleteMemberFeedback,
  patchMemberFeedback,
} from "@/lib/feedback/service";
import { countMemberFeedbackVotesToday } from "@/lib/feedback/vote-rate-limit";
import { isWithinFeedbackEditWindow } from "@/lib/feedback/edit-window";

describe("feedback edit window", () => {
  it("allows edits within 24h", () => {
    const created = new Date("2026-01-01T12:00:00.000Z");
    const now = new Date("2026-01-02T11:59:59.000Z");
    expect(isWithinFeedbackEditWindow(created, now)).toBe(true);
  });

  it("blocks edits after 24h", () => {
    const created = new Date("2026-01-01T12:00:00.000Z");
    const now = new Date("2026-01-02T12:00:01.000Z");
    expect(isWithinFeedbackEditWindow(created, now)).toBe(false);
  });
});

describe("patchMemberFeedback", () => {
  beforeEach(() => {
    vi.mocked(prisma.feedback.findUnique).mockReset();
    vi.mocked(prisma.feedback.update).mockReset();
  });

  it("rejects edit from non-owner (UC-SC-81)", async () => {
    vi.mocked(prisma.feedback.findUnique).mockResolvedValue({
      id: "f1",
      personId: "other",
      status: "open",
      createdAt: new Date(),
    } as never);

    const result = await patchMemberFeedback("member", "f1", { title: "New" });
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.status).toBe(403);
  });

  it("rejects edit when status is not open", async () => {
    const createdAt = new Date();
    vi.mocked(prisma.feedback.findUnique).mockResolvedValue({
      id: "f1",
      personId: "member",
      status: "planned",
      createdAt,
    } as never);

    const result = await patchMemberFeedback("member", "f1", { title: "New" });
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.status).toBe(422);
      expect(result.error).toBe(FEEDBACK_EDIT_BLOCKED_MESSAGE);
    }
  });
});

describe("deleteMemberFeedback", () => {
  beforeEach(() => {
    vi.mocked(prisma.feedback.findUnique).mockReset();
    vi.mocked(prisma.feedback.delete).mockReset();
  });

  it("deletes own open feedback within window", async () => {
    vi.mocked(prisma.feedback.findUnique).mockResolvedValue({
      id: "f1",
      personId: "member",
      status: "open",
      createdAt: new Date(),
    } as never);

    const result = await deleteMemberFeedback("member", "f1");
    expect(result.ok).toBe(true);
    expect(prisma.feedback.delete).toHaveBeenCalled();
  });
});

describe("addMemberFeedbackVote", () => {
  const now = new Date("2026-06-15T18:00:00.000Z");

  beforeEach(() => {
    vi.mocked(prisma.feedback.findUnique).mockReset();
    vi.mocked(prisma.feedbackVote.findUnique).mockReset();
    vi.mocked(prisma.feedbackVote.create).mockReset();
    vi.mocked(prisma.feedbackVote.count).mockReset();
    vi.mocked(prisma.systemConfig.findUnique).mockReset();
    vi.mocked(countMemberFeedbackVotesToday).mockReset();

    vi.mocked(prisma.feedback.findUnique).mockResolvedValue({
      id: "f1",
      status: "open",
    } as never);
    vi.mocked(prisma.feedbackVote.findUnique).mockResolvedValue(null);
    vi.mocked(prisma.systemConfig.findUnique).mockResolvedValue({
      feedbackVoteDailyLimit: 20,
    } as never);
    vi.mocked(prisma.feedbackVote.count).mockResolvedValue(1);
    vi.mocked(countMemberFeedbackVotesToday).mockResolvedValue(0);
  });

  it("rejects duplicate vote on the same item (UC-SC-89)", async () => {
    vi.mocked(prisma.feedbackVote.findUnique).mockResolvedValue({
      id: "vote_existing",
    } as never);

    const result = await addMemberFeedbackVote("member", "f1", now);
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.status).toBe(409);
    }
  });

  it("rejects votes on declined feedback", async () => {
    vi.mocked(prisma.feedback.findUnique).mockResolvedValue({
      id: "f1",
      status: "declined",
    } as never);

    const result = await addMemberFeedbackVote("member", "f1", now);
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.status).toBe(422);
      expect(result.error).toBe(FEEDBACK_DECLINED_VOTE_MESSAGE);
    }
  });

  it("rejects when daily vote limit reached", async () => {
    vi.mocked(countMemberFeedbackVotesToday).mockResolvedValue(20);

    const result = await addMemberFeedbackVote("member", "f1", now);
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.status).toBe(429);
      expect(result.error).toBe(FEEDBACK_VOTE_RATE_LIMIT_MESSAGE);
    }
  });

  it("allows vote when below daily limit (UC-SC-108)", async () => {
    vi.mocked(countMemberFeedbackVotesToday).mockResolvedValue(19);
    vi.mocked(prisma.feedbackVote.count).mockResolvedValue(1);

    const result = await addMemberFeedbackVote("member", "f1", now);
    expect(result.ok).toBe(true);
    expect(prisma.feedbackVote.create).toHaveBeenCalled();
  });
});

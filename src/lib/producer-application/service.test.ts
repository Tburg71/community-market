import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/db", () => ({
  prisma: {
    producerApplication: {
      findMany: vi.fn(),
      findUnique: vi.fn(),
      create: vi.fn(),
      update: vi.fn(),
    },
    $transaction: vi.fn(),
    role: { create: vi.fn() },
    producerOnboarding: { upsert: vi.fn() },
    adminAction: { create: vi.fn() },
  },
}));

vi.mock("@/lib/email/producer-application-notifications", () => ({
  dispatchProducerApplicationApprovedEmail: vi.fn(),
  dispatchProducerApplicationDeniedEmail: vi.fn(),
}));

import { prisma } from "@/lib/db";
import {
  dispatchProducerApplicationApprovedEmail,
  dispatchProducerApplicationDeniedEmail,
} from "@/lib/email/producer-application-notifications";

import {
  getMemberProducerApplicationStatus,
  submitProducerApplication,
} from "./service";

describe("getMemberProducerApplicationStatus", () => {
  beforeEach(() => {
    vi.resetAllMocks();
  });

  it("blocks members who already have producer role", async () => {
    const result = await getMemberProducerApplicationStatus("p1", [
      "member",
      "producer",
    ]);
    expect(result.canSubmit).toBe(false);
    expect(result.blockReason).toContain("already a producer");
  });

  it("blocks resubmit after denial (appeal via founder)", async () => {
    vi.mocked(prisma.producerApplication.findMany).mockResolvedValue([
      {
        id: "app1",
        personId: "p1",
        note: null,
        status: "denied",
        createdAt: new Date(),
        decidedAt: new Date(),
      },
    ]);

    const result = await getMemberProducerApplicationStatus("p1", ["member"]);
    expect(result.canSubmit).toBe(false);
    expect(result.status).toBe("denied");
    expect(result.blockReason).toContain("appeal");
  });
});

describe("submitProducerApplication", () => {
  beforeEach(() => {
    vi.resetAllMocks();
  });

  it("creates a pending application when eligible", async () => {
    vi.mocked(prisma.producerApplication.findMany).mockResolvedValue([]);
    vi.mocked(prisma.producerApplication.create).mockResolvedValue({
      id: "new-app",
    } as never);

    const result = await submitProducerApplication("p1", ["member"], "Eggs");

    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.data.applicationId).toBe("new-app");
    }
    expect(prisma.producerApplication.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          personId: "p1",
          status: "pending",
          note: "Eggs",
        }),
      }),
    );
  });
});

describe("producer application notifications", () => {
  it("exports dispatch helpers for approve/deny wiring", () => {
    expect(dispatchProducerApplicationApprovedEmail).toBeDefined();
    expect(dispatchProducerApplicationDeniedEmail).toBeDefined();
  });
});
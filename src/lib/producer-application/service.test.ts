import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/db", () => ({
  prisma: {
    person: { findUnique: vi.fn() },
    producerApplication: {
      findMany: vi.fn(),
      findUnique: vi.fn(),
      findFirst: vi.fn(),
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
  grantProducerAccess,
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

describe("grantProducerAccess", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("rejects when user is already a producer", async () => {
    vi.mocked(prisma.$transaction).mockImplementation(async (fn) =>
      fn({
        person: {
          findUnique: vi.fn().mockResolvedValue({
            id: "p1",
            email: "p@example.com",
            roles: [{ role: "member" }, { role: "producer" }],
          }),
        },
        producerApplication: { findFirst: vi.fn(), update: vi.fn() },
        role: { create: vi.fn() },
        producerOnboarding: { upsert: vi.fn() },
        adminAction: { create: vi.fn() },
      } as never),
    );

    const result = await grantProducerAccess({
      adminId: "a1",
      personId: "p1",
      reason: "Appeal approved offline",
    });

    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.status).toBe(409);
      expect(result.error).toContain("already a producer");
    }
  });

  it("grants producer, flips denied application, logs action, and notifies", async () => {
    const update = vi.fn();
    const roleCreate = vi.fn();
    const adminActionCreate = vi.fn();
    const onboardingUpsert = vi.fn();

    vi.mocked(prisma.$transaction).mockImplementation(async (fn) =>
      fn({
        person: {
          findUnique: vi.fn().mockResolvedValue({
            id: "p1",
            email: "p@example.com",
            roles: [{ role: "member" }],
          }),
        },
        producerApplication: {
          findFirst: vi
            .fn()
            .mockResolvedValueOnce(null)
            .mockResolvedValueOnce({
              id: "app-denied",
              status: "denied",
            }),
          update,
        },
        role: { create: roleCreate },
        producerOnboarding: { upsert: onboardingUpsert },
        adminAction: { create: adminActionCreate },
      } as never),
    );

    const result = await grantProducerAccess({
      adminId: "a1",
      personId: "p1",
      reason: "Appeal approved after review",
    });

    expect(result.ok).toBe(true);
    expect(update).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: "app-denied" },
        data: expect.objectContaining({ status: "approved" }),
      }),
    );
    expect(roleCreate).toHaveBeenCalledWith(
      expect.objectContaining({
        data: { personId: "p1", role: "producer" },
      }),
    );
    expect(onboardingUpsert).toHaveBeenCalled();
    expect(adminActionCreate).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          action: "role_change",
          reason: expect.stringContaining("Grant producer:"),
        }),
      }),
    );
    expect(dispatchProducerApplicationApprovedEmail).toHaveBeenCalledWith({
      applicantId: "p1",
      email: "p@example.com",
    });
  });

  it("rejects short reasons", async () => {
    const result = await grantProducerAccess({
      adminId: "a1",
      personId: "p1",
      reason: "no",
    });

    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.status).toBe(422);
    }
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });
});
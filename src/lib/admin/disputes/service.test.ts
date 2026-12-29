import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/db", () => ({
  prisma: {
    dispute: { findUnique: vi.fn(), update: vi.fn() },
    $transaction: vi.fn(),
  },
}));

vi.mock("@/lib/admin/log-admin-action", () => ({
  logAdminAction: vi.fn(),
}));

vi.mock("./order-cancel", () => ({
  adminCancelLinkedOrder: vi.fn(),
}));

import { prisma } from "@/lib/db";
import { logAdminAction } from "@/lib/admin/log-admin-action";

import { adminCancelLinkedOrder } from "./order-cancel";
import {
  adminDismissDispute,
  adminReopenDispute,
  adminResolveDispute,
  adminSetDisputeInvestigating,
} from "./service";

describe("adminSetDisputeInvestigating", () => {
  beforeEach(() => {
    vi.mocked(prisma.dispute.findUnique).mockReset();
    vi.mocked(prisma.$transaction).mockReset();
  });

  it("rejects when dispute is resolved (UC-SC-21)", async () => {
    vi.mocked(prisma.dispute.findUnique).mockResolvedValue({
      id: "d1",
      status: "resolved",
      reporterId: "r1",
      counterpartyId: "p1",
      orderId: null,
    } as never);

    const result = await adminReopenDispute({
      adminId: "admin",
      disputeId: "d1",
      reason: "Try again",
    });

    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.status).toBe(422);
      expect(result.error).toContain("cannot be reopened");
    }
  });

  it("sets open dispute to investigating", async () => {
    vi.mocked(prisma.dispute.findUnique).mockResolvedValue({
      id: "d1",
      status: "open",
      reporterId: "r1",
      counterpartyId: "p1",
      orderId: null,
    } as never);
    vi.mocked(prisma.$transaction).mockImplementation(async (fn) =>
      fn({
        dispute: { update: vi.fn() },
        adminAction: { create: vi.fn() },
      } as never),
    );

    const result = await adminSetDisputeInvestigating({
      adminId: "admin_1",
      disputeId: "d1",
      reason: "Reviewing details",
    });

    expect(result.ok).toBe(true);
  });
});

describe("adminResolveDispute", () => {
  beforeEach(() => {
    vi.mocked(prisma.dispute.findUnique).mockReset();
    vi.mocked(prisma.$transaction).mockReset();
  });

  it("resolves with note", async () => {
    vi.mocked(prisma.dispute.findUnique).mockResolvedValue({
      id: "d1",
      status: "investigating",
      reporterId: "r1",
      counterpartyId: "p1",
      orderId: null,
    } as never);
    vi.mocked(prisma.$transaction).mockImplementation(async (fn) =>
      fn({
        dispute: { update: vi.fn() },
        adminAction: { create: vi.fn() },
      } as never),
    );

    const result = await adminResolveDispute({
      adminId: "admin_1",
      disputeId: "d1",
      reason: "Refund coordinated offline",
    });

    expect(result.ok).toBe(true);
    if (result.ok) expect(result.data.status).toBe("resolved");
  });
});

describe("adminDismissDispute", () => {
  beforeEach(() => {
    vi.mocked(prisma.dispute.findUnique).mockReset();
    vi.mocked(prisma.$transaction).mockReset();
  });

  it("dismisses open dispute", async () => {
    vi.mocked(prisma.dispute.findUnique).mockResolvedValue({
      id: "d1",
      status: "open",
      reporterId: "r1",
      counterpartyId: "p1",
      orderId: null,
    } as never);
    vi.mocked(prisma.$transaction).mockImplementation(async (fn) =>
      fn({
        dispute: { update: vi.fn() },
        adminAction: { create: vi.fn() },
      } as never),
    );

    const result = await adminDismissDispute({
      adminId: "admin_1",
      disputeId: "d1",
      reason: "Insufficient evidence",
    });

    expect(result.ok).toBe(true);
  });
});

describe("admin dispute cancel order", () => {
  beforeEach(() => {
    vi.mocked(prisma.dispute.findUnique).mockReset();
    vi.mocked(adminCancelLinkedOrder).mockReset();
    vi.mocked(logAdminAction).mockReset();
  });

  it("logs admin actions when order cancelled", async () => {
    vi.mocked(prisma.dispute.findUnique).mockResolvedValue({
      id: "d1",
      status: "open",
      reporterId: "r1",
      counterpartyId: "p1",
      orderId: "order_1",
    } as never);
    vi.mocked(adminCancelLinkedOrder).mockResolvedValue({
      ok: true,
      data: { orderId: "order_1" },
    });

    const { adminDisputeCancelOrder } = await import("./service");
    const result = await adminDisputeCancelOrder({
      adminId: "admin_1",
      disputeId: "d1",
      reason: "Policy violation on order",
    });

    expect(result.ok).toBe(true);
    expect(logAdminAction).toHaveBeenCalled();
  });
});
import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/db", () => ({
  prisma: {
    batch: { findUnique: vi.fn() },
    product: { findUnique: vi.fn() },
    productMedia: { findUnique: vi.fn() },
    paymentQR: { findUnique: vi.fn() },
    order: { findUnique: vi.fn() },
    orderTrustRating: { findMany: vi.fn() },
    $transaction: vi.fn(),
  },
}));

vi.mock("@/lib/batch/batch-control", () => ({
  cancelBatchById: vi.fn(),
}));

vi.mock("@/lib/admin/log-admin-action", () => ({
  logAdminAction: vi.fn(),
}));

vi.mock("@/lib/trust/recompute-trust-badges", () => ({
  recomputeTrustBadgeTiers: vi.fn(),
}));

import { prisma } from "@/lib/db";
import { cancelBatchById } from "@/lib/batch/batch-control";
import { logAdminAction } from "@/lib/admin/log-admin-action";
import { recomputeTrustBadgeTiers } from "@/lib/trust/recompute-trust-badges";

import {
  adminCancelBatch,
  adminSetProductStatus,
  adminVoidOrderTrustRatings,
} from "./actions";

vi.mock("@/lib/product/service", () => ({
  patchProduct: vi.fn(),
  deleteProduct: vi.fn(),
}));

describe("adminSetProductStatus", () => {
  beforeEach(() => {
    vi.mocked(prisma.product.findUnique).mockReset();
  });

  it("rejects empty reason", async () => {
    const result = await adminSetProductStatus({
      adminId: "admin",
      productId: "prod_1",
      status: "paused",
      reason: "  ",
    });
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.status).toBe(422);
  });
});

describe("adminCancelBatch", () => {
  beforeEach(() => {
    vi.mocked(cancelBatchById).mockReset();
    vi.mocked(logAdminAction).mockReset();
    vi.mocked(prisma.batch.findUnique).mockReset();
  });

  it("rejects empty reason", async () => {
    const result = await adminCancelBatch({
      adminId: "admin",
      batchId: "batch_1",
      reason: "  ",
    });
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.status).toBe(422);
  });

  it("logs admin action when batch is cancelled", async () => {
    vi.mocked(cancelBatchById).mockResolvedValue({
      batch: { id: "batch_1", status: "cancelled" } as never,
      alreadyCancelled: false,
      ordersCancelled: 1,
      queueEntriesCancelled: 0,
      auctionsCancelled: 0,
      bidsLost: 0,
      membersNotified: 1,
    });
    vi.mocked(prisma.batch.findUnique).mockResolvedValue({
      product: { producerId: "producer_1" },
    } as never);

    const result = await adminCancelBatch({
      adminId: "admin_1",
      batchId: "batch_1",
      reason: "Policy violation",
    });

    expect(result.ok).toBe(true);
    expect(logAdminAction).toHaveBeenCalledWith(
      expect.objectContaining({
        action: "entity_cancellation",
        targetEntityType: "batch",
        targetEntityId: "batch_1",
      }),
    );
  });
});

describe("adminVoidOrderTrustRatings", () => {
  beforeEach(() => {
    vi.mocked(prisma.order.findUnique).mockReset();
    vi.mocked(prisma.orderTrustRating.findMany).mockReset();
    vi.mocked(prisma.$transaction).mockReset();
    vi.mocked(recomputeTrustBadgeTiers).mockReset();
  });

  it("voids selected ratings and triggers badge recompute", async () => {
    vi.mocked(prisma.order.findUnique).mockResolvedValue({
      id: "order_1",
      memberId: "m1",
      producerId: "p1",
    } as never);
    vi.mocked(prisma.orderTrustRating.findMany).mockResolvedValue([
      {
        id: "rating_1",
        rateeId: "p1",
        voidedAt: null,
      },
    ] as never);

    vi.mocked(prisma.$transaction).mockImplementation(async (fn) =>
      fn({
        orderTrustRating: { update: vi.fn() },
        adminAction: { create: vi.fn() },
      } as never),
    );

    const result = await adminVoidOrderTrustRatings({
      adminId: "admin_1",
      orderId: "order_1",
      target: "all",
      reason: "Shill pattern",
    });

    expect(result.ok).toBe(true);
    expect(recomputeTrustBadgeTiers).toHaveBeenCalled();
  });
});
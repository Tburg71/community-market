import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/db", () => ({
  prisma: {
    order: { count: vi.fn(), findMany: vi.fn() },
    batch: { count: vi.fn(), findMany: vi.fn() },
    auction: { count: vi.fn(), findMany: vi.fn() },
    queueEntry: { count: vi.fn(), findMany: vi.fn() },
    productMedia: { count: vi.fn(), findMany: vi.fn() },
    paymentQR: { count: vi.fn(), findMany: vi.fn() },
    adminAction: { count: vi.fn(), findMany: vi.fn() },
  },
}));

import { prisma } from "@/lib/db";

import {
  ADMIN_ORDERS_LIST_DEFAULT_LIMIT,
  buildAdminAuditLogWhere,
  buildAdminBatchesListWhere,
  buildAdminProductsListWhere,
  listAdminOrders,
} from "./queries";

describe("buildAdminBatchesListWhere", () => {
  it("scopes status when not all", () => {
    expect(buildAdminBatchesListWhere({ status: "open" })).toEqual({
      status: "open",
    });
  });
});

describe("buildAdminProductsListWhere", () => {
  it("combines producer, grouping, and status filters", () => {
    expect(
      buildAdminProductsListWhere({
        producerId: "person_1",
        grouping: "food",
        status: "active",
      }),
    ).toEqual({
      producerId: "person_1",
      grouping: "food",
      status: "active",
    });
  });
});

describe("buildAdminAuditLogWhere", () => {
  it("scopes action filter", () => {
    expect(
      buildAdminAuditLogWhere({ action: "role_change" }),
    ).toEqual({ action: "role_change" });
  });
});

describe("listAdminOrders", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("returns nextCursor when a full page is returned", async () => {
    const rows = Array.from({ length: ADMIN_ORDERS_LIST_DEFAULT_LIMIT }, (_, i) => ({
      id: `order-${i}`,
      status: "ordered",
      fulfillmentMethod: "pickup",
      pickupLocationSnapshot: null,
      requestedAt: new Date(),
      member: { displayName: "M", postalCode: null },
      producer: { displayName: "P" },
      items: [{ quantity: 1, product: { name: "Eggs" } }],
    }));

    vi.mocked(prisma.order.count).mockResolvedValue(80);
    vi.mocked(prisma.order.findMany).mockResolvedValue(rows as never);

    const result = await listAdminOrders();

    expect(result.items).toHaveLength(ADMIN_ORDERS_LIST_DEFAULT_LIMIT);
    expect(result.nextCursor).toBe(`order-${ADMIN_ORDERS_LIST_DEFAULT_LIMIT - 1}`);
    expect(result.totalCount).toBe(80);
  });

  it("passes cursor pagination to findMany", async () => {
    vi.mocked(prisma.order.count).mockResolvedValue(0);
    vi.mocked(prisma.order.findMany).mockResolvedValue([] as never);

    await listAdminOrders({ cursor: "order-5", limit: 10 });

    expect(prisma.order.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        take: 10,
        skip: 1,
        cursor: { id: "order-5" },
      }),
    );
  });
});
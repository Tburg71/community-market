import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/db", () => ({
  prisma: {
    product: {
      findFirst: vi.fn(),
    },
    productSubscription: {
      findMany: vi.fn(),
      findFirst: vi.fn(),
      create: vi.fn(),
      update: vi.fn(),
      delete: vi.fn(),
    },
  },
}));

import { prisma } from "@/lib/db";

import {
  listMemberProductSubscriptions,
  subscribeMemberToProduct,
  unsubscribeMemberFromProduct,
} from "./service";

describe("product subscription service", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("returns active subscriptions for active products (UC-S-09)", async () => {
    vi.mocked(prisma.productSubscription.findMany).mockResolvedValue([
      {
        id: "sub_1",
        productId: "prod_1",
        status: "active",
        createdAt: new Date("2026-01-15T00:00:00.000Z"),
        product: { id: "prod_1", name: "Goat milk", status: "active" },
      },
      {
        id: "sub_2",
        productId: "prod_2",
        status: "active",
        createdAt: new Date("2026-01-10T00:00:00.000Z"),
        product: { id: "prod_2", name: "Paused item", status: "paused" },
      },
    ] as never);

    const rows = await listMemberProductSubscriptions("member_1");
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({
      id: "sub_1",
      productName: "Goat milk",
    });
  });

  it("subscribes to an active product", async () => {
    vi.mocked(prisma.product.findFirst).mockResolvedValue({
      id: "prod_1",
      name: "Honey",
    } as never);
    vi.mocked(prisma.productSubscription.findFirst).mockResolvedValue(null);
    vi.mocked(prisma.productSubscription.create).mockResolvedValue({
      id: "sub_new",
      memberId: "member_1",
      productId: "prod_1",
      status: "active",
      createdAt: new Date("2026-02-01T00:00:00.000Z"),
    } as never);

    const result = await subscribeMemberToProduct("member_1", "prod_1");
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.subscription.productName).toBe("Honey");
    }
  });

  it("reactivates an existing subscription row", async () => {
    vi.mocked(prisma.product.findFirst).mockResolvedValue({
      id: "prod_1",
      name: "Honey",
    } as never);
    vi.mocked(prisma.productSubscription.findFirst).mockResolvedValue({
      id: "sub_old",
      status: "paused",
    } as never);
    vi.mocked(prisma.productSubscription.update).mockResolvedValue({
      id: "sub_old",
      memberId: "member_1",
      productId: "prod_1",
      status: "active",
      createdAt: new Date("2026-01-01T00:00:00.000Z"),
    } as never);

    const result = await subscribeMemberToProduct("member_1", "prod_1");
    expect(result.ok).toBe(true);
    expect(prisma.productSubscription.create).not.toHaveBeenCalled();
  });

  it("returns 404 when product is missing or inactive", async () => {
    vi.mocked(prisma.product.findFirst).mockResolvedValue(null);
    const result = await subscribeMemberToProduct("member_1", "missing");
    expect(result).toMatchObject({ ok: false, status: 404 });
  });

  it("rejects unsubscribe for another member (UC-SC-85 IDOR pattern)", async () => {
    vi.mocked(prisma.productSubscription.findFirst).mockResolvedValue(null);

    const result = await unsubscribeMemberFromProduct("member_2", "sub_1");
    expect(result).toMatchObject({ ok: false, status: 404 });
    expect(prisma.productSubscription.delete).not.toHaveBeenCalled();
  });

  it("deletes subscription for the owner", async () => {
    vi.mocked(prisma.productSubscription.findFirst).mockResolvedValue({
      id: "sub_1",
    } as never);

    const result = await unsubscribeMemberFromProduct("member_1", "sub_1");
    expect(result).toMatchObject({ ok: true, status: 204 });
    expect(prisma.productSubscription.delete).toHaveBeenCalledWith({
      where: { id: "sub_1" },
    });
  });
});
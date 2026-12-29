import type { ProductSubscriptionStatus } from "@prisma/client";

import { prisma } from "@/lib/db";

export type ProductSubscriptionDto = {
  id: string;
  productId: string;
  productName: string;
  status: ProductSubscriptionStatus;
  createdAt: string;
};

export async function listMemberProductSubscriptions(
  memberId: string,
): Promise<ProductSubscriptionDto[]> {
  const rows = await prisma.productSubscription.findMany({
    where: { memberId, status: "active" },
    include: { product: { select: { id: true, name: true, status: true } } },
    orderBy: { createdAt: "desc" },
  });

  return rows
    .filter((row) => row.product.status === "active")
    .map((row) => ({
      id: row.id,
      productId: row.productId,
      productName: row.product.name,
      status: row.status,
      createdAt: row.createdAt.toISOString(),
    }));
}

export async function subscribeMemberToProduct(
  memberId: string,
  productId: string,
): Promise<
  | { ok: true; subscription: ProductSubscriptionDto }
  | { ok: false; status: 404 }
> {
  const product = await prisma.product.findFirst({
    where: { id: productId, status: "active" },
    select: { id: true, name: true },
  });
  if (!product) return { ok: false, status: 404 };

  const existing = await prisma.productSubscription.findFirst({
    where: { memberId, productId: product.id },
  });

  let subscriptionId: string;
  let createdAt: Date;
  let status: ProductSubscriptionStatus = "active";

  if (existing) {
    const updated = await prisma.productSubscription.update({
      where: { id: existing.id },
      data: { status: "active" },
    });
    subscriptionId = updated.id;
    createdAt = updated.createdAt;
    status = updated.status;
  } else {
    const created = await prisma.productSubscription.create({
      data: { memberId, productId: product.id, status: "active" },
    });
    subscriptionId = created.id;
    createdAt = created.createdAt;
  }

  return {
    ok: true,
    subscription: {
      id: subscriptionId,
      productId: product.id,
      productName: product.name,
      status,
      createdAt: createdAt.toISOString(),
    },
  };
}

export async function unsubscribeMemberFromProduct(
  memberId: string,
  subscriptionId: string,
): Promise<{ ok: boolean; status: 404 | 204 }> {
  const row = await prisma.productSubscription.findFirst({
    where: { id: subscriptionId, memberId },
    select: { id: true },
  });
  if (!row) return { ok: false, status: 404 };

  await prisma.productSubscription.delete({ where: { id: subscriptionId } });
  return { ok: true, status: 204 };
}
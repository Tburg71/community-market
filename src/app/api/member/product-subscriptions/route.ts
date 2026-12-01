import { NextResponse } from "next/server";
import { z } from "zod";

import { requireSession } from "@/lib/api/session-auth";
import { prisma } from "@/lib/db";

const bodySchema = z.object({
  productId: z.string().min(1),
});

export async function POST(request: Request) {
  const auth = await requireSession();
  if (!auth.ok) return auth.response;

  const json: unknown = await request.json().catch(() => null);
  const parsed = bodySchema.safeParse(json);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Validation failed", details: parsed.error.flatten() },
      { status: 422 },
    );
  }

  const product = await prisma.product.findFirst({
    where: { id: parsed.data.productId, status: "active" },
    select: { id: true },
  });
  if (!product) {
    return NextResponse.json({ error: "Product not found" }, { status: 404 });
  }

  const existing = await prisma.productSubscription.findFirst({
    where: {
      memberId: auth.userId,
      productId: product.id,
    },
  });

  if (existing) {
    await prisma.productSubscription.update({
      where: { id: existing.id },
      data: { status: "active" },
    });
  } else {
    await prisma.productSubscription.create({
      data: {
        memberId: auth.userId,
        productId: product.id,
        status: "active",
      },
    });
  }

  return NextResponse.json({ subscribed: true });
}
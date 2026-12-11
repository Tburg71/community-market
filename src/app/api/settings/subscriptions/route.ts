import { NextResponse } from "next/server";
import { z } from "zod";

import { requireSession } from "@/lib/api/session-auth";
import {
  listMemberProductSubscriptions,
  subscribeMemberToProduct,
} from "@/lib/product-subscription/service";

const createSchema = z.object({
  productId: z.string().min(1),
});

export async function GET() {
  const auth = await requireSession();
  if (!auth.ok) return auth.response;

  const subscriptions = await listMemberProductSubscriptions(auth.userId);
  return NextResponse.json({ subscriptions });
}

export async function POST(request: Request) {
  const auth = await requireSession();
  if (!auth.ok) return auth.response;

  const json: unknown = await request.json().catch(() => null);
  const parsed = createSchema.safeParse(json);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Validation failed", details: parsed.error.flatten() },
      { status: 422 },
    );
  }

  const result = await subscribeMemberToProduct(
    auth.userId,
    parsed.data.productId,
  );
  if (!result.ok) {
    return NextResponse.json({ error: "Product not found" }, { status: 404 });
  }

  return NextResponse.json({ subscription: result.subscription });
}
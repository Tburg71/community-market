import { NextResponse } from "next/server";

import { requireProducerAccess } from "@/lib/api/producer-auth";
import { loadProducerOrderDetail } from "@/lib/order/producer-order-service";

type RouteContext = { params: Promise<{ ref: string }> };

export async function GET(_request: Request, context: RouteContext) {
  const auth = await requireProducerAccess();
  if (!auth.ok) return auth.response;

  const { ref } = await context.params;
  const order = await loadProducerOrderDetail(auth.userId, ref);
  if (!order) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  return NextResponse.json({ order });
}
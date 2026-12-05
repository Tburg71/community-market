import { NextResponse } from "next/server";

import { requireSession } from "@/lib/api/session-auth";
import { loadMemberOrderDetail } from "@/lib/order/order-detail-service";

type RouteContext = { params: Promise<{ ref: string }> };

export async function GET(_request: Request, context: RouteContext) {
  const auth = await requireSession();
  if (!auth.ok) return auth.response;

  const { ref } = await context.params;
  const order = await loadMemberOrderDetail(auth.userId, ref);
  if (!order) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  return NextResponse.json({ order });
}
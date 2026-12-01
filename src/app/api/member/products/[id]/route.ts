import { NextResponse } from "next/server";

import { requireSession } from "@/lib/api/session-auth";
import { loadMemberProductDetail } from "@/lib/member/product-detail-service";

type RouteContext = { params: Promise<{ id: string }> };

export async function GET(_request: Request, context: RouteContext) {
  const auth = await requireSession();
  if (!auth.ok) return auth.response;

  const { id } = await context.params;
  const detail = await loadMemberProductDetail(auth.userId, id);
  if (!detail) {
    return NextResponse.json({ error: "Product not found" }, { status: 404 });
  }

  return NextResponse.json(detail);
}
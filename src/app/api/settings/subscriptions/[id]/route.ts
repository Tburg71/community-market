import { NextResponse } from "next/server";

import { requireSession } from "@/lib/api/session-auth";
import { unsubscribeMemberFromProduct } from "@/lib/product-subscription/service";

type RouteParams = { params: Promise<{ id: string }> };

export async function DELETE(_request: Request, context: RouteParams) {
  const auth = await requireSession();
  if (!auth.ok) return auth.response;

  const { id } = await context.params;
  const result = await unsubscribeMemberFromProduct(auth.userId, id);
  if (!result.ok) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  return new NextResponse(null, { status: 204 });
}
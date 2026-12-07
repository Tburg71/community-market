import { NextResponse } from "next/server";

import { requireSession } from "@/lib/api/session-auth";
import { loadMemberBidDetail } from "@/lib/bid/service";

type RouteContext = { params: Promise<{ ref: string }> };

export async function GET(_request: Request, context: RouteContext) {
  const auth = await requireSession();
  if (!auth.ok) return auth.response;

  const { ref } = await context.params;
  const bid = await loadMemberBidDetail(auth.userId, ref);
  if (!bid) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  return NextResponse.json({ bid });
}
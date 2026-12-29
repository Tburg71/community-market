import { NextResponse } from "next/server";

import { requireSession } from "@/lib/api/session-auth";
import { softDeleteMemberPaymentQr } from "@/lib/payment-qr/service";

type RouteContext = { params: Promise<{ id: string }> };

export async function DELETE(_request: Request, context: RouteContext) {
  const auth = await requireSession();
  if (!auth.ok) return auth.response;

  const { id } = await context.params;
  const result = await softDeleteMemberPaymentQr(auth.userId, id);
  if (!result.ok) {
    return NextResponse.json({ error: result.error }, { status: result.status });
  }

  return NextResponse.json({ ok: true });
}
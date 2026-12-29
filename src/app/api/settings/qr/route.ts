import { NextResponse } from "next/server";

import { requireSession } from "@/lib/api/session-auth";
import {
  createMemberPaymentQr,
  listMemberPaymentQrs,
} from "@/lib/payment-qr/service";
import { createPaymentQrBodySchema } from "@/lib/payment-qr/validation";

export async function GET() {
  const auth = await requireSession();
  if (!auth.ok) return auth.response;

  const { qrs, maxQrs } = await listMemberPaymentQrs(auth.userId);
  return NextResponse.json({ qrs, maxQrs });
}

export async function POST(request: Request) {
  const auth = await requireSession();
  if (!auth.ok) return auth.response;

  const json: unknown = await request.json().catch(() => null);
  const parsed = createPaymentQrBodySchema.safeParse(json);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Validation failed", details: parsed.error.flatten() },
      { status: 422 },
    );
  }

  const result = await createMemberPaymentQr(auth.userId, parsed.data);
  if (!result.ok) {
    return NextResponse.json({ error: result.error }, { status: result.status });
  }

  return NextResponse.json({ qr: result.qr }, { status: 201 });
}
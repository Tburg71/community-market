import { NextResponse } from "next/server";
import { z } from "zod";

import { adminSetProducerPaidThrough } from "@/lib/admin/producer-plans/service";
import { requireAdmin } from "@/lib/api/admin-auth";

const bodySchema = z.object({
  reason: z.string(),
  paidThrough: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
});

function parsePaidThroughDate(value: string): Date {
  return new Date(`${value}T23:59:59.000Z`);
}

export async function POST(
  request: Request,
  context: { params: Promise<{ producerId: string }> },
) {
  const adminAuth = await requireAdmin();
  if (!adminAuth.ok) return adminAuth.response;

  const { producerId } = await context.params;
  const json: unknown = await request.json().catch(() => null);
  const parsed = bodySchema.safeParse(json);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Validation failed", details: parsed.error.flatten() },
      { status: 422 },
    );
  }

  const result = await adminSetProducerPaidThrough({
    adminId: adminAuth.adminId,
    producerId,
    paidThrough: parsePaidThroughDate(parsed.data.paidThrough),
    reason: parsed.data.reason,
  });

  if (!result.ok) {
    return NextResponse.json({ error: result.error }, { status: result.status });
  }

  return NextResponse.json({ paidThrough: result.data.paidThrough.toISOString() });
}
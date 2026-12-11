import { NextResponse } from "next/server";
import { z } from "zod";

import { adminSetProducerTierPaid } from "@/lib/admin/producer-plans/service";
import { requireAdmin } from "@/lib/api/admin-auth";

const bodySchema = z.object({
  reason: z.string(),
  paidThrough: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/)
    .optional(),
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

  const result = await adminSetProducerTierPaid({
    adminId: adminAuth.adminId,
    producerId,
    reason: parsed.data.reason,
    paidThrough:
      parsed.data.paidThrough ?
        parsePaidThroughDate(parsed.data.paidThrough)
      : null,
  });

  if (!result.ok) {
    return NextResponse.json({ error: result.error }, { status: result.status });
  }

  return NextResponse.json(result.data);
}
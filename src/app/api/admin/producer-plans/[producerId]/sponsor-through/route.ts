import { NextResponse } from "next/server";
import { z } from "zod";

import { adminSetProducerSponsorThrough } from "@/lib/admin/producer-plans/service";
import { requireAdmin } from "@/lib/api/admin-auth";

const bodySchema = z.object({
  reason: z.string(),
  sponsorThrough: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
});

function parseEndOfDayUtc(value: string): Date {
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

  const result = await adminSetProducerSponsorThrough({
    adminId: adminAuth.adminId,
    producerId,
    sponsorThrough: parseEndOfDayUtc(parsed.data.sponsorThrough),
    reason: parsed.data.reason,
  });

  if (!result.ok) {
    return NextResponse.json({ error: result.error }, { status: result.status });
  }

  return NextResponse.json({
    sponsorThrough: result.data.sponsorThrough.toISOString(),
  });
}
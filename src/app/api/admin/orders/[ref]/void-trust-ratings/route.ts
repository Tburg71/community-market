import { NextResponse } from "next/server";
import { z } from "zod";

import { adminVoidOrderTrustRatings } from "@/lib/admin/override/actions";
import { requireAdmin } from "@/lib/api/admin-auth";

const bodySchema = z.object({
  reason: z.string().min(3).max(2000),
  target: z.union([z.literal("all"), z.string().min(1)]),
});

export async function POST(
  request: Request,
  context: { params: Promise<{ ref: string }> },
) {
  const adminAuth = await requireAdmin();
  if (!adminAuth.ok) return adminAuth.response;

  const { ref } = await context.params;
  const json: unknown = await request.json().catch(() => null);
  const parsed = bodySchema.safeParse(json);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Validation failed", details: parsed.error.flatten() },
      { status: 422 },
    );
  }

  const result = await adminVoidOrderTrustRatings({
    adminId: adminAuth.adminId,
    orderId: ref,
    target: parsed.data.target,
    reason: parsed.data.reason,
  });

  if (!result.ok) {
    return NextResponse.json({ error: result.error }, { status: result.status });
  }

  return NextResponse.json(result.data);
}
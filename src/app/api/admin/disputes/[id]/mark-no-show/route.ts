import { NextResponse } from "next/server";
import { z } from "zod";

import { adminDisputeMarkNoShow } from "@/lib/admin/disputes/service";
import { requireAdmin } from "@/lib/api/admin-auth";

const bodySchema = z.object({
  reason: z.string().min(3).max(2000),
  party: z.enum(["buyer", "producer"]),
});

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const adminAuth = await requireAdmin();
  if (!adminAuth.ok) return adminAuth.response;

  const { id } = await context.params;
  const json: unknown = await request.json().catch(() => null);
  const parsed = bodySchema.safeParse(json);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Validation failed", details: parsed.error.flatten() },
      { status: 422 },
    );
  }

  const result = await adminDisputeMarkNoShow({
    adminId: adminAuth.adminId,
    disputeId: id,
    party: parsed.data.party,
    reason: parsed.data.reason,
  });

  if (!result.ok) {
    return NextResponse.json({ error: result.error }, { status: result.status });
  }

  return NextResponse.json(result.data);
}
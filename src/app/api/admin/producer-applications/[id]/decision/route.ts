import { NextResponse } from "next/server";
import { z } from "zod";

import { requireAdmin } from "@/lib/api/admin-auth";
import { decideProducerApplication } from "@/lib/producer-application/service";

const bodySchema = z.object({
  decision: z.enum(["approved", "denied"]),
  reason: z.string().min(3).max(2000),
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

  const result = await decideProducerApplication({
    adminId: adminAuth.adminId,
    applicationId: id,
    decision: parsed.data.decision,
    reason: parsed.data.reason,
  });

  if (!result.ok) {
    return NextResponse.json({ error: result.error }, { status: result.status });
  }

  return NextResponse.json({ personId: result.data.personId });
}
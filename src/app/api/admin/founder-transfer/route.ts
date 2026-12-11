import { NextResponse } from "next/server";
import { z } from "zod";

import { transferFounderRole } from "@/lib/admin/user-management/service";
import { requireFounder } from "@/lib/api/admin-auth";

const bodySchema = z.object({
  targetPersonId: z.string().min(1),
  reason: z.string().min(3).max(2000),
  confirmed: z.literal(true),
});

export async function POST(request: Request) {
  const founderAuth = await requireFounder();
  if (!founderAuth.ok) return founderAuth.response;

  const json: unknown = await request.json().catch(() => null);
  const parsed = bodySchema.safeParse(json);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Validation failed", details: parsed.error.flatten() },
      { status: 422 },
    );
  }

  const result = await transferFounderRole({
    founderId: founderAuth.adminId,
    targetPersonId: parsed.data.targetPersonId,
    reason: parsed.data.reason,
    confirmed: parsed.data.confirmed,
  });

  if (!result.ok) {
    return NextResponse.json({ error: result.error }, { status: result.status });
  }

  return NextResponse.json({ newFounderId: result.data.newFounderId });
}
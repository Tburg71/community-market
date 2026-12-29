import { NextResponse } from "next/server";
import { z } from "zod";

import { adminRemoveProductMedia } from "@/lib/admin/override/actions";
import { requireAdmin } from "@/lib/api/admin-auth";

const bodySchema = z.object({
  reason: z.string().min(3).max(2000),
});

export async function POST(
  request: Request,
  context: { params: Promise<{ mediaId: string }> },
) {
  const adminAuth = await requireAdmin();
  if (!adminAuth.ok) return adminAuth.response;

  const { mediaId } = await context.params;
  const json: unknown = await request.json().catch(() => null);
  const parsed = bodySchema.safeParse(json);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Validation failed", details: parsed.error.flatten() },
      { status: 422 },
    );
  }

  const result = await adminRemoveProductMedia({
    adminId: adminAuth.adminId,
    mediaId,
    reason: parsed.data.reason,
  });

  if (!result.ok) {
    return NextResponse.json({ error: result.error }, { status: result.status });
  }

  return NextResponse.json(result.data);
}
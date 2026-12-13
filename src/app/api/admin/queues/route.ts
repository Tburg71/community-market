import { NextResponse } from "next/server";

import { listAdminQueueEntries } from "@/lib/admin/override/queries";
import { requireAdmin } from "@/lib/api/admin-auth";

export async function GET(request: Request) {
  const adminAuth = await requireAdmin();
  if (!adminAuth.ok) return adminAuth.response;

  const url = new URL(request.url);
  const cursor = url.searchParams.get("cursor")?.trim() || undefined;

  const result = await listAdminQueueEntries({ cursor });

  return NextResponse.json({
    entries: result.items.map((entry) => ({
      ...entry,
      targetDate: entry.targetDate?.toISOString() ?? null,
      joinedAt: entry.joinedAt.toISOString(),
    })),
    nextCursor: result.nextCursor,
    totalCount: result.totalCount,
  });
}
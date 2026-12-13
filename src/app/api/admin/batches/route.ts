import type { BatchStatus } from "@prisma/client";
import { NextResponse } from "next/server";

import { listAdminBatches } from "@/lib/admin/override/queries";
import { requireAdmin } from "@/lib/api/admin-auth";

function parseStatus(raw: string | null): BatchStatus | "all" {
  const allowed: BatchStatus[] = [
    "scheduled",
    "open",
    "closed",
    "ready",
    "picked_up",
    "cancelled",
  ];
  if (raw && allowed.includes(raw as BatchStatus)) {
    return raw as BatchStatus;
  }
  return "all";
}

export async function GET(request: Request) {
  const adminAuth = await requireAdmin();
  if (!adminAuth.ok) return adminAuth.response;

  const url = new URL(request.url);
  const status = parseStatus(url.searchParams.get("status"));
  const cursor = url.searchParams.get("cursor")?.trim() || undefined;

  const result = await listAdminBatches({ status, cursor });

  return NextResponse.json({
    batches: result.items.map((batch) => ({
      ...batch,
      openAt: batch.openAt.toISOString(),
      closeAt: batch.closeAt.toISOString(),
    })),
    nextCursor: result.nextCursor,
    totalCount: result.totalCount,
  });
}
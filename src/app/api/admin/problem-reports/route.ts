import type { ProblemReportStatus } from "@prisma/client";
import { NextResponse } from "next/server";

import { listAdminProblemReports } from "@/lib/admin/problem-reports/queries";
import { requireAdmin } from "@/lib/api/admin-auth";

const STATUS_VALUES: ProblemReportStatus[] = [
  "open",
  "investigating",
  "resolved",
  "closed",
];

export async function GET(request: Request) {
  const adminAuth = await requireAdmin();
  if (!adminAuth.ok) return adminAuth.response;

  const url = new URL(request.url);
  const statusParam = url.searchParams.get("status");
  let status: ProblemReportStatus | undefined;
  if (statusParam) {
    if (!STATUS_VALUES.includes(statusParam as ProblemReportStatus)) {
      return NextResponse.json({ error: "Invalid status filter" }, { status: 422 });
    }
    status = statusParam as ProblemReportStatus;
  }

  const limitRaw = url.searchParams.get("limit");
  const cursorRaw = url.searchParams.get("cursor");
  const limit =
    limitRaw != null && limitRaw.length > 0 ?
      Number.parseInt(limitRaw, 10)
    : undefined;
  if (limit !== undefined && (!Number.isFinite(limit) || limit < 1 || limit > 100)) {
    return NextResponse.json({ error: "Invalid limit" }, { status: 422 });
  }

  const cursor = cursorRaw?.trim() || undefined;

  const { items, nextCursor } = await listAdminProblemReports({
    status,
    limit,
    cursor,
  });

  return NextResponse.json({ items, nextCursor });
}
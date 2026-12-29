import type { AdminActionKind } from "@prisma/client";
import { NextResponse } from "next/server";

import { listAdminAuditLog } from "@/lib/admin/override/queries";
import { requireAdmin } from "@/lib/api/admin-auth";

const FILTER_ACTIONS: AdminActionKind[] = [
  "entity_cancellation",
  "entity_removal",
  "trust_rating_void",
  "feedback_moderation",
  "problem_report_moderation",
  "dispute_action",
  "producer_request_decision",
  "role_change",
  "person_sanction",
  "founder_transfer",
  "other",
];

function parseAction(raw: string | null): AdminActionKind | undefined {
  if (!raw) return undefined;
  return FILTER_ACTIONS.includes(raw as AdminActionKind) ?
      (raw as AdminActionKind)
    : undefined;
}

export async function GET(request: Request) {
  const adminAuth = await requireAdmin();
  if (!adminAuth.ok) return adminAuth.response;

  const url = new URL(request.url);
  const action = parseAction(url.searchParams.get("action"));
  const cursor = url.searchParams.get("cursor")?.trim() || undefined;

  const result = await listAdminAuditLog({ action, cursor });

  return NextResponse.json({
    rows: result.items.map((row) => ({
      ...row,
      createdAt: row.createdAt.toISOString(),
    })),
    nextCursor: result.nextCursor,
    totalCount: result.totalCount,
  });
}
import { NextResponse } from "next/server";

import { listAdminAuctions } from "@/lib/admin/override/queries";
import { requireAdmin } from "@/lib/api/admin-auth";

export async function GET(request: Request) {
  const adminAuth = await requireAdmin();
  if (!adminAuth.ok) return adminAuth.response;

  const url = new URL(request.url);
  const cursor = url.searchParams.get("cursor")?.trim() || undefined;

  const result = await listAdminAuctions({ cursor });

  return NextResponse.json({
    auctions: result.items.map((auction) => ({
      ...auction,
      endsAt: auction.endsAt.toISOString(),
    })),
    nextCursor: result.nextCursor,
    totalCount: result.totalCount,
  });
}
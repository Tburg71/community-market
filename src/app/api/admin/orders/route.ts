import { NextResponse } from "next/server";

import { listAdminOrders } from "@/lib/admin/override/queries";
import { requireAdmin } from "@/lib/api/admin-auth";

export async function GET(request: Request) {
  const adminAuth = await requireAdmin();
  if (!adminAuth.ok) return adminAuth.response;

  const url = new URL(request.url);
  const cursor = url.searchParams.get("cursor")?.trim() || undefined;

  const result = await listAdminOrders({ cursor });

  return NextResponse.json({
    orders: result.items.map((order) => ({
      ...order,
      requestedAt: order.requestedAt.toISOString(),
    })),
    nextCursor: result.nextCursor,
    totalCount: result.totalCount,
  });
}
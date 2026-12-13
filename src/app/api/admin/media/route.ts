import { NextResponse } from "next/server";

import {
  listAdminPaymentQrs,
  listAdminProductMedia,
} from "@/lib/admin/override/queries";
import { requireAdmin } from "@/lib/api/admin-auth";

export async function GET(request: Request) {
  const adminAuth = await requireAdmin();
  if (!adminAuth.ok) return adminAuth.response;

  const url = new URL(request.url);
  const kind = url.searchParams.get("kind");
  const cursor = url.searchParams.get("cursor")?.trim() || undefined;

  if (kind === "product") {
    const result = await listAdminProductMedia({ cursor });
    return NextResponse.json({
      kind: "product",
      items: result.items,
      nextCursor: result.nextCursor,
      totalCount: result.totalCount,
    });
  }

  if (kind === "payment") {
    const result = await listAdminPaymentQrs({ cursor });
    return NextResponse.json({
      kind: "payment",
      items: result.items,
      nextCursor: result.nextCursor,
      totalCount: result.totalCount,
    });
  }

  return NextResponse.json({ error: "Invalid kind" }, { status: 400 });
}
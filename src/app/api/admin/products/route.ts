import type { ProductGrouping, ProductStatus } from "@prisma/client";
import { NextResponse } from "next/server";

import { listAdminProducts } from "@/lib/admin/override/queries";
import { requireAdmin } from "@/lib/api/admin-auth";

function parseGrouping(raw: string | null): ProductGrouping | "all" {
  if (raw === "food" || raw === "livestock") return raw;
  return "all";
}

function parseStatus(raw: string | null): ProductStatus | "all" {
  if (raw === "draft" || raw === "active" || raw === "paused") return raw;
  return "all";
}

export async function GET(request: Request) {
  const adminAuth = await requireAdmin();
  if (!adminAuth.ok) return adminAuth.response;

  const url = new URL(request.url);
  const grouping = parseGrouping(url.searchParams.get("grouping"));
  const status = parseStatus(url.searchParams.get("status"));
  const producerId = url.searchParams.get("producerId")?.trim() || undefined;
  const cursor = url.searchParams.get("cursor")?.trim() || undefined;

  const result = await listAdminProducts({
    grouping,
    status,
    producerId,
    cursor,
  });

  return NextResponse.json({
    products: result.items,
    nextCursor: result.nextCursor,
    totalCount: result.totalCount,
  });
}
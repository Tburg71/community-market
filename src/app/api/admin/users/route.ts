import { NextResponse } from "next/server";

import { requireAdmin } from "@/lib/api/admin-auth";
import {
  listAdminUsers,
  type ListUsersFilter,
  type ListUsersStatus,
} from "@/lib/admin/user-management/service";

function parseListUsersFilter(value: string | null): ListUsersFilter {
  if (value === "members" || value === "producers") return value;
  return "all";
}

function parseListUsersStatus(value: string | null): ListUsersStatus {
  return value === "removed" ? "removed" : "active";
}

export async function GET(request: Request) {
  const adminAuth = await requireAdmin();
  if (!adminAuth.ok) return adminAuth.response;

  const url = new URL(request.url);
  const search = url.searchParams.get("q")?.trim() ?? "";
  const filter = parseListUsersFilter(url.searchParams.get("filter"));
  const status = parseListUsersStatus(url.searchParams.get("status"));
  const cursor = url.searchParams.get("cursor")?.trim() || undefined;

  const result = await listAdminUsers({
    search,
    filter,
    status,
    cursor,
  });

  return NextResponse.json({
    users: result.users.map((user) => ({
      ...user,
      createdAt: user.createdAt.toISOString(),
    })),
    nextCursor: result.nextCursor,
    totalCount: result.totalCount,
  });
}
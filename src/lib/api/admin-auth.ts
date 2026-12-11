import { NextResponse } from "next/server";

import { auth } from "@/lib/auth";
import { hasAdminAccess } from "@/lib/roles";

export type AdminAuthResult =
  | { ok: true; adminId: string; roles: string[] }
  | { ok: false; response: NextResponse };

export async function requireAdmin(): Promise<AdminAuthResult> {
  const session = await auth();
  const roles = session?.user?.roles ?? [];
  if (!session?.user?.id || !hasAdminAccess(roles)) {
    return {
      ok: false,
      response: NextResponse.json({ error: "Forbidden" }, { status: 403 }),
    };
  }
  return { ok: true, adminId: session.user.id, roles };
}

export async function requireFounder(): Promise<AdminAuthResult> {
  const session = await auth();
  const roles = session?.user?.roles ?? [];
  if (!session?.user?.id || !roles.includes("founder")) {
    return {
      ok: false,
      response: NextResponse.json({ error: "Forbidden" }, { status: 403 }),
    };
  }
  return { ok: true, adminId: session.user.id, roles };
}
import { NextResponse } from "next/server";

import { auth } from "@/lib/auth";

export type SessionAuthResult =
  | { ok: true; userId: string }
  | { ok: false; response: NextResponse };

export async function requireSession(): Promise<SessionAuthResult> {
  const session = await auth();
  if (!session?.user?.id) {
    return {
      ok: false,
      response: NextResponse.json({ error: "Unauthorized" }, { status: 401 }),
    };
  }
  return { ok: true, userId: session.user.id };
}
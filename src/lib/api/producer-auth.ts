import { NextResponse } from "next/server";

import { auth } from "@/lib/auth";
import { hasProducerAccess } from "@/lib/roles";

export type ProducerAuthSuccess = { userId: string };

export type ProducerAuthResult =
  | { ok: true; userId: string }
  | { ok: false; response: NextResponse };

export async function requireProducerAccess(): Promise<ProducerAuthResult> {
  const session = await auth();
  if (!session?.user?.id) {
    return {
      ok: false,
      response: NextResponse.json({ error: "Unauthorized" }, { status: 401 }),
    };
  }
  if (!hasProducerAccess(session.user.roles)) {
    return {
      ok: false,
      response: NextResponse.json({ error: "Forbidden" }, { status: 403 }),
    };
  }
  return { ok: true, userId: session.user.id };
}
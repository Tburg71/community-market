import { NextResponse } from "next/server";

import { loadMemberActivity } from "@/lib/activity/member-activity-service";
import { requireSession } from "@/lib/api/session-auth";

export async function GET() {
  const auth = await requireSession();
  if (!auth.ok) return auth.response;

  const activity = await loadMemberActivity(auth.userId);
  return NextResponse.json({ activity });
}
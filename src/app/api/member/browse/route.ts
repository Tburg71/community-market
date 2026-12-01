import { NextResponse } from "next/server";

import { requireSession } from "@/lib/api/session-auth";
import { loadMemberBrowseCatalog } from "@/lib/member/browse-service";

export async function GET() {
  const auth = await requireSession();
  if (!auth.ok) return auth.response;

  try {
    const payload = await loadMemberBrowseCatalog(auth.userId);
    return NextResponse.json(payload);
  } catch (error) {
    console.error("member browse GET failed", error);
    return NextResponse.json(
      { error: "Could not load browse catalog" },
      { status: 500 },
    );
  }
}
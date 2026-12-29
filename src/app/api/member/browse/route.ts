import { NextResponse } from "next/server";

import { logApiRouteError } from "@/lib/observability/log-api-route-error";

import { requireSession } from "@/lib/api/session-auth";
import { parseBrowseCatalogPagination } from "@/lib/member/browse-pagination";
import { loadMemberBrowseCatalog } from "@/lib/member/browse-service";

export async function GET(request: Request) {
  const auth = await requireSession();
  if (!auth.ok) return auth.response;

  const parsed = parseBrowseCatalogPagination(new URL(request.url).searchParams);
  if (!parsed.ok) {
    return NextResponse.json({ error: "Invalid pagination" }, { status: 422 });
  }

  try {
    const payload = await loadMemberBrowseCatalog(auth.userId, parsed.value);
    return NextResponse.json(payload);
  } catch (error) {
    logApiRouteError("member browse GET failed", error);
    return NextResponse.json(
      { error: "Could not load browse catalog" },
      { status: 500 },
    );
  }
}
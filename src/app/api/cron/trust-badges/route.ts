import { NextResponse } from "next/server";

import { isCronAuthorized } from "@/lib/api/cron-auth";
import { runCronRoute } from "@/lib/api/cron-route";
import { recomputeTrustBadgeTiers } from "@/lib/trust/recompute-trust-badges";

export async function POST(request: Request) {
  if (!isCronAuthorized(request)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  return runCronRoute("trust-badges", () => recomputeTrustBadgeTiers());
}

export async function GET(request: Request) {
  return POST(request);
}
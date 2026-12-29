import { NextResponse } from "next/server";

import { isCronAuthorized } from "@/lib/api/cron-auth";
import { runCronRoute } from "@/lib/api/cron-route";
import { runTriageSignalsJob } from "@/lib/admin/triage-signals-job";

export async function POST(request: Request) {
  if (!isCronAuthorized(request)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  return runCronRoute("triage-signals", () => runTriageSignalsJob());
}

export async function GET(request: Request) {
  return POST(request);
}
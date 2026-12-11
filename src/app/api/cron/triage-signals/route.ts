import { NextResponse } from "next/server";

import { isCronAuthorized } from "@/lib/api/cron-auth";
import { runTriageSignalsJob } from "@/lib/admin/triage-signals-job";

export async function POST(request: Request) {
  if (!isCronAuthorized(request)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const result = await runTriageSignalsJob();
  return NextResponse.json(result);
}

export async function GET(request: Request) {
  return POST(request);
}
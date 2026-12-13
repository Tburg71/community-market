import { NextResponse } from "next/server";

import { isCronAuthorized } from "@/lib/api/cron-auth";
import { runCronRoute } from "@/lib/api/cron-route";
import { runProcessDeferredSmsJob } from "@/lib/sms/process-deferred";

export async function POST(request: Request) {
  if (!isCronAuthorized(request)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  return runCronRoute("sms-deferred", () => runProcessDeferredSmsJob());
}

export async function GET(request: Request) {
  return POST(request);
}
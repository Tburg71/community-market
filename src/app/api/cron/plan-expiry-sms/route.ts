import { NextResponse } from "next/server";

import { isCronAuthorized } from "@/lib/api/cron-auth";
import { runCronRoute } from "@/lib/api/cron-route";
import { runPlanExpirySmsJob } from "@/lib/producer/plan-expiry-sms-job";

export async function POST(request: Request) {
  if (!isCronAuthorized(request)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  return runCronRoute("plan-expiry-sms", () => runPlanExpirySmsJob());
}

export async function GET(request: Request) {
  return POST(request);
}
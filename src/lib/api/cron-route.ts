import { NextResponse } from "next/server";

import { reportServerError } from "@/lib/observability/report-server-error";

/** Runs a cron job body and returns JSON; uncaught errors are reported to Sentry and return 500. */
export async function runCronRoute<T>(
  jobName: string,
  run: () => Promise<T>,
): Promise<NextResponse> {
  try {
    const result = await run();
    return NextResponse.json(result);
  } catch (error) {
    reportServerError(error, { cronJob: jobName });
    console.error(`[cron] ${jobName} failed`, error);
    return NextResponse.json(
      { error: "Cron job failed", job: jobName },
      { status: 500 },
    );
  }
}
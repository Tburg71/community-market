import { NextResponse } from "next/server";

import { isCronAuthorized } from "@/lib/api/cron-auth";
import { runCronRoute } from "@/lib/api/cron-route";
import { cleanupOrphanedMediaUploads } from "@/lib/media/orphan-cleanup";

export async function POST(request: Request) {
  if (!isCronAuthorized(request)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  return runCronRoute("media-orphan-cleanup", () =>
    cleanupOrphanedMediaUploads(),
  );
}

export async function GET(request: Request) {
  return POST(request);
}
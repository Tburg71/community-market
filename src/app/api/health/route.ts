import { NextResponse } from "next/server";

import { isHealthProbeAuthorized } from "@/lib/api/health-probe-auth";
import { prisma } from "@/lib/db";
import { logApiRouteError } from "@/lib/observability/log-api-route-error";

export async function GET(request: Request) {
  if (!isHealthProbeAuthorized(request)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    await prisma.$queryRaw`SELECT 1`;
    return NextResponse.json({ status: "ok", database: "connected" });
  } catch (error) {
    logApiRouteError("health check failed", error);
    return NextResponse.json(
      { status: "error", database: "disconnected" },
      { status: 503 },
    );
  }
}
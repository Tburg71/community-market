import { NextResponse } from "next/server";

import { cleanupOrphanedMediaUploads } from "@/lib/media/orphan-cleanup";

function authorized(request: Request): boolean {
  const secret = process.env.CRON_SECRET;
  if (!secret) return process.env.NODE_ENV !== "production";
  const header = request.headers.get("authorization");
  return header === `Bearer ${secret}`;
}

export async function POST(request: Request) {
  if (!authorized(request)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const result = await cleanupOrphanedMediaUploads();
  return NextResponse.json(result);
}

export async function GET(request: Request) {
  return POST(request);
}
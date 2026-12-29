import { NextResponse } from "next/server";

import { isCronAuthorized } from "@/lib/api/cron-auth";
import { runCronRoute } from "@/lib/api/cron-route";
import { runAuctionConfirmExpiryJob } from "@/lib/auction/confirm-expiry-job";

export async function POST(request: Request) {
  if (!isCronAuthorized(request)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  return runCronRoute("bid-winner-expiry", () => runAuctionConfirmExpiryJob());
}

export async function GET(request: Request) {
  return POST(request);
}
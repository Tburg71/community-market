import { NextResponse } from "next/server";

import { logApiRouteError } from "@/lib/observability/log-api-route-error";

import { requireSession } from "@/lib/api/session-auth";
import { BidServiceError } from "@/lib/bid/errors";
import { placeMemberBid } from "@/lib/bid/service";
import { parsePlaceBidBody } from "@/lib/bid/validation";

export async function POST(request: Request) {
  const auth = await requireSession();
  if (!auth.ok) return auth.response;

  const json: unknown = await request.json().catch(() => null);
  const parsed = parsePlaceBidBody(json);
  if (!parsed.ok) {
    return NextResponse.json(
      { error: "Validation failed", details: parsed.error },
      { status: 422 },
    );
  }

  try {
    const bid = await placeMemberBid(auth.userId, parsed.value);
    return NextResponse.json({ bid }, { status: 201 });
  } catch (error) {
    if (error instanceof BidServiceError) {
      return NextResponse.json(
        { error: error.message, details: error.details },
        { status: error.status },
      );
    }
    logApiRouteError("bids POST failed", error);
    return NextResponse.json({ error: "Could not place bid" }, { status: 500 });
  }
}